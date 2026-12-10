/*
 * The production build of the app for `neo-docs analyze`: the project's own Angular CLI (found from
 * the workspace up, as the preview build finds it) runs
 *   ng build <project> --configuration <c> --stats-json --output-path <work folder>/build
 * so the dist folder of the project is not touched. Angular writes the files into `build/browser/`
 * and the esbuild stats file next to it (`browser-stats.json`; `stats.json` before Angular 20).
 * With a stats file from the config or the command line, nothing is built.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { angularModulesOf } = require('../../install/load-module.cjs');

const STATS_NAMES = ['browser-stats.json', 'stats.json'];

/** The Angular CLI of the workspace, with a clear error when it is missing. */
function ngOfWorkspace(root) {
  const ng = path.join(angularModulesOf(root), '@angular/cli/bin/ng.js');
  if (!fs.existsSync(ng)) throw new Error(`The workspace has no Angular CLI (${ng}). Install @angular/cli and @angular/build in it.`);
  return ng;
}

/** The stats file of a build folder, or null. */
function findStatsFile(folder) {
  const name = STATS_NAMES.find((candidate) => fs.existsSync(path.join(folder, candidate)));
  return name ? path.join(folder, name) : null;
}

/** The folder with the output files of a stats file: its `browser` folder, else its own folder. */
function outputFolderOf(statsFile) {
  const browser = path.join(path.dirname(statsFile), 'browser');
  return fs.existsSync(path.join(browser, 'index.html')) ? browser : path.dirname(statsFile);
}

/**
 * Builds the app. A failed build with a stats file (for example a budget error) goes on: the
 * analysis then reports the budgets itself.
 * @returns {{ statsFile: string, outputFolder: string, isBuildFailed: boolean }}
 */
function buildApp({ root, project, configuration, buildFolder, isQuiet = false }) {
  fs.rmSync(buildFolder, { recursive: true, force: true });
  const args = [ngOfWorkspace(root), 'build', project, '--configuration', configuration, '--stats-json', '--output-path', buildFolder];
  const result = spawnSync(process.execPath, args, {
    cwd: root, stdio: ['ignore', isQuiet ? 'pipe' : 'inherit', isQuiet ? 'pipe' : 'inherit'], encoding: 'utf8',
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' }, maxBuffer: 64 * 1024 * 1024,
  });
  const statsFile = findStatsFile(buildFolder);
  if (!statsFile) {
    const tail = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n').slice(-6).join('\n');
    throw new Error(`ng build ${project} did not write a stats file (exit code ${result.status}).${tail ? `\n${tail}` : ''}`);
  }
  return { statsFile, outputFolder: outputFolderOf(statsFile), isBuildFailed: result.status !== 0 };
}

/** A stats file that exists: its output folder. */
function useStatsFile(statsFile) {
  if (!fs.existsSync(statsFile)) throw new Error(`The stats file ${statsFile} does not exist. Run ng build with --stats-json first, or leave out the stats file.`);
  return { statsFile, outputFolder: outputFolderOf(statsFile), isBuildFailed: false };
}

module.exports = { buildApp, useStatsFile, findStatsFile, outputFolderOf };
