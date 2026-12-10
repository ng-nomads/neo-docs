/**
 * The library job of `neo-docs dev`, after a change of a library or docs file:
 * 1. extraction (library .ts, .html, .md, sidecars, examples md) into the data folder. It runs in a
 *    child process (about 1.5 s), so the server still answers while it runs;
 * 2. the generated preview inputs: the library's generate steps (Tailwind), registry, sidecar data,
 *    example components. Only changed files are written.
 * It says what changed: the data of the shell, and the generated inputs (then Angular rebuilds).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { refreshLibraryData, refreshShellData } = require('../../../preview/tools/prepare-build.cjs');
const { GENERATED, ROOT } = require('../../../preview/tools/read-config.cjs');
const { listFiles } = require('../../../preview/tools/generate/write-if-changed.cjs');
const { writeQualityData } = require('../quality/report/write-quality-data.cjs');
const { INVENTORY_FILES } = require('../extract/inventory/write-inventory.cjs');
const { GUIDE_FILES } = require('../extract/guides/write-guides.cjs');
const { createPhaseTimer, isProfileOn } = require('../profile/phase-timer.cjs');
const { refreshGroupsData, groupsOf } = require('../../../preview/tools/workspace/prepare-workspace.cjs');

const EXTRACT_MAIN = path.join(__dirname, '../extract/main.cjs');
/** The extractor writes md paths relative to its working folder: the neo-docs folder (checkout) or the project (installed). */
const BASE_DIR = ROOT;
const PROBLEM_LINE = /^\s+(.+?):(\d+): (error|warning): (.*)$/;

/** The guide pages next to library.json (data/guides/**), sorted. */
function guidePageFiles(dataDir) {
  const folder = path.join(dataDir, GUIDE_FILES.pages);
  return fs.existsSync(folder) ? listFiles(folder).sort().map((file) => path.join(folder, file)) : [];
}

/** More than one library: site.js and the data scripts of each library (data/libraries/<slug>/). None with one library. */
function siteDataFiles(dataDir) {
  const folder = path.join(dataDir, 'libraries');
  const scripts = fs.existsSync(folder) ? listFiles(folder).filter((file) => file.endsWith('.js')).sort().map((file) => path.join(folder, file)) : [];
  return [path.join(dataDir, 'site.js'), ...scripts];
}

/** A hash of the shell data (library, sidecars, and the inventory and the guides next to library.json). */
function dataFingerprint(config) {
  const hash = crypto.createHash('sha256');
  const dataDir = config.data ? path.dirname(config.data) : null;
  const lazyFiles = dataDir ? [path.join(dataDir, INVENTORY_FILES.script), path.join(dataDir, GUIDE_FILES.script), ...guidePageFiles(dataDir), ...siteDataFiles(dataDir)] : [];
  [config.data, config.sidecarData, ...lazyFiles].filter((file) => file && fs.existsSync(file)).forEach((file) => {
    hash.update(file).update(fs.readFileSync(file));
  });
  return hash.digest('hex');
}

/** A hash of the generated preview inputs: preview/generated/, or the generated folder of each preview group (more than one library). */
function generatedFingerprint(config) {
  const hash = crypto.createHash('sha256');
  const folders = config && config.isMultiLibrary ? groupsOf(config).map((group) => group.workspace.generated) : [GENERATED];
  folders.forEach((folder) => listFiles(folder).sort().forEach((file) => hash.update(file).update(fs.readFileSync(path.join(folder, file)))));
  return hash.digest('hex');
}

/** `--library` values for the extract process. */
const libraryArgs = (config) => (config.libraryFilter || []).flatMap((value) => ['--library', value]);

/**
 * The output lines of one extract run: in the dev extract worker when there is one (it keeps the
 * program between runs, extract/session/), else in a new process (`neo-docs build`, the first start).
 */
function extractLines(config, worker, changedFiles = null) {
  const outputDir = path.dirname(config.data);
  const libraries = config.libraryFilter && config.libraryFilter.length ? config.libraryFilter : undefined;
  if (worker) return worker.extract({ repoRoot: config.libraryRoot, libraryDir: config.sourceDir, outputDir, configFile: config.file, changedFiles, libraries });
  const args = [EXTRACT_MAIN, config.libraryRoot, config.sourceDir, outputDir, config.file, ...libraryArgs(config)];
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, { cwd: BASE_DIR, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) { reject(new Error(`Extraction failed: ${(stderr || error.message).trim().split('\n').slice(-6).join('\n')}`)); return; }
      if (isProfileOn() && stderr) process.stderr.write(stderr);
      resolve(stdout.split('\n'));
    });
  });
}

/**
 * Runs the extractor, then adds the quality results (quality/report/write-quality-data.cjs).
 * Resolves with its problems (examples md errors and warnings).
 * @param options.isBuild true in `neo-docs build`: quality comes from the CI reports first
 * @param options.worker  the dev extract worker (extract/session/worker-client.cjs); none: a new process
 * @param options.timer   the phase timer of the caller (profile/phase-timer.cjs)
 * @param options.changedFiles the saved files (dev): with more than one library, only their library is extracted again
 */
async function runExtraction(config, { isBuild = false, worker = null, timer = createPhaseTimer('extraction'), changedFiles = null } = {}) {
  const lines = await timer.measure(worker ? 'extraction (worker)' : 'extraction (new process)', () => extractLines(config, worker, changedFiles));
  const problems = lines.map((line) => line.match(PROBLEM_LINE)).filter(Boolean)
    .map(([, file, line, level, message]) => ({ file, line: Number(line), column: 0, level, message }));
  timer.measure('quality data', () => writeQualityData(config, { isBuild }));
  return problems;
}

/**
 * @param options.isExtracted false for a style-only change (no new data, only the generate steps)
 * @param options.isGenerated false when no changed file is in the library: the generate steps then do not run
 * @param options.isShellOnly `neo-docs dev --shell-only`: no preview inputs, only the shell data
 * @param options.worker      the dev extract worker
 * @param options.changedFiles the saved files of this batch
 * @returns {{ isDataChanged, isGeneratedChanged, problems }}
 */
async function runLibraryJob(config, { isExtracted, isGenerated = true, isShellOnly = false, worker = null, changedFiles = null }) {
  const timer = createPhaseTimer('dev library job');
  const dataBefore = timer.measure('fingerprints', () => dataFingerprint(config));
  const generatedBefore = timer.measure('fingerprints', () => generatedFingerprint(config));
  const problems = isExtracted ? await runExtraction(config, { worker, timer, changedFiles }) : [];
  if (isShellOnly) refreshShellData(config);
  else if (config.isMultiLibrary) timer.measure('generate steps and data inputs', () => refreshGroupsData(config, { isGenerated }));
  else timer.measure('generate steps and data inputs', () => refreshLibraryData(config, { isGenerated }));
  const result = {
    isDataChanged: timer.measure('fingerprints', () => dataFingerprint(config)) !== dataBefore,
    isGeneratedChanged: timer.measure('fingerprints', () => generatedFingerprint(config)) !== generatedBefore,
    problems,
  };
  timer.print();
  return result;
}

module.exports = { runLibraryJob, runExtraction, dataFingerprint };
