/*
 * One analysis: which project, the build (or a given stats file), the report, the budgets, and
 * `analyze.json` in the analysis folder of the project:
 *   installed  <project>/.neo-docs/analyze/<app>/   (install/work-folders.cjs)
 *   checkout   .cache/analyze/<app>/
 * The folder also holds `build/`: the output of the analysis build. `--out` sets another folder.
 */
const fs = require('fs');
const path = require('path');
const { readAnalyzeConfig } = require('../config/analyze-config.cjs');
const { pickProject, checkBuilder, budgetsOf, angularVersion } = require('../config/app-projects.cjs');
const { buildApp, useStatsFile } = require('../build/app-build.cjs');
const { buildReport } = require('./build-report.cjs');
const { checkBudgets } = require('../budgets/budget-check.cjs');
const { workFolders, ensureWorkFolder } = require('../../install/work-folders.cjs');

const REPORT_NAME = 'analyze.json';

/** The analysis folder of an app for a config. */
function analysisFolder(configFile, project) {
  const folders = workFolders(configFile);
  return path.join(folders.isInstalled ? ensureWorkFolder(folders.work) : folders.cache, 'analyze', project);
}

/** The config object of a config file (JSON). */
const readRawConfig = (configFile) => JSON.parse(fs.readFileSync(configFile, 'utf8'));

/**
 * @param {{ configFile: string, project?: string, statsFile?: string, outFolder?: string, isQuiet?: boolean }} options
 *   project, statsFile, outFolder: the command line values; they win over the config
 * @returns {{ report: Record<string, any>, file: string, settings: ReturnType<typeof readAnalyzeConfig>, isBuildFailed: boolean }}
 */
function runAnalysis(options) {
  const settings = readAnalyzeConfig(readRawConfig(options.configFile), options.configFile);
  const { name, build } = pickProject(settings.root, options.project || settings.project);
  const statsFile = options.statsFile ? path.resolve(options.statsFile) : settings.statsFile;
  const folder = options.outFolder ? path.resolve(options.outFolder) : analysisFolder(options.configFile, name);
  const budgets = budgetsOf(build, settings.configuration);
  const builder = statsFile ? build.builder || build.executor || null : checkBuilder(name, build);
  fs.mkdirSync(folder, { recursive: true });
  const output = statsFile ? useStatsFile(statsFile) : buildApp({ root: settings.root, project: name, configuration: settings.configuration, buildFolder: path.join(folder, 'build'), isQuiet: options.isQuiet });
  const metafile = JSON.parse(fs.readFileSync(output.statsFile, 'utf8'));
  if (!metafile || !metafile.outputs || !metafile.inputs) throw new Error(`${output.statsFile} is not an esbuild stats file (it has no "inputs" and "outputs").`);
  const about = { project: name, configuration: settings.configuration, angular: angularVersion(settings.root), builder };
  const { report, facts } = buildReport({ metafile, outputFolder: output.outputFolder, root: settings.root, about });
  const full = { ...report, budgets: checkBudgets(budgets, facts) };
  const file = path.join(folder, REPORT_NAME);
  fs.writeFileSync(file, `${JSON.stringify(full)}\n`);
  return { report: full, file, settings, isBuildFailed: output.isBuildFailed };
}

module.exports = { runAnalysis, analysisFolder, readRawConfig, REPORT_NAME };
