/*
 * The analysis on the site (the Bundle page, js/bundle/). Only with `analyze.enabled: true`:
 * - dev: the last analysis (`neo-docs analyze` writes it) becomes data/bundle.js on each page load,
 *   and the page head gets `<meta name="neo-data-bundle" content="data/bundle.js">`. Dev never
 *   builds the app;
 * - build: a new analysis runs (once per process), and data/bundle.js becomes a hashed lazy file
 *   with the same meta tag (cli/site-build/lazy-data.cjs). data/bundle.json stays for tools.
 * Off (the default): no file, no meta tag, so the site is as before.
 */
const fs = require('fs');
const path = require('path');
const { runAnalysis, analysisFolder, REPORT_NAME } = require('../report/run-analysis.cjs');
const { pickProject } = require('../config/app-projects.cjs');
const { summaryLines } = require('../report/summary-print.cjs');

const BUNDLE_FILES = Object.freeze({ script: 'bundle.js', json: 'bundle.json', global: 'NEO_BUNDLE', meta: 'neo-data-bundle' });
const RUNS = new Map();
const NOTES = new Set();

/** Prints a note once per process. */
function noteOnce(text) {
  if (NOTES.has(text)) return;
  NOTES.add(text);
  console.log(text);
}

/** Writes a file only when its content changes. */
function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

/** Writes data/bundle.js (for the shell) and data/bundle.json (for tools). */
function writeBundleData(dataDir, json) {
  writeIfChanged(path.join(dataDir, BUNDLE_FILES.json), json.endsWith('\n') ? json : `${json}\n`);
  writeIfChanged(path.join(dataDir, BUNDLE_FILES.script), `window.${BUNDLE_FILES.global} = ${json.trim()};\n`);
}

function removeBundleData(dataDir) {
  [BUNDLE_FILES.script, BUNDLE_FILES.json].forEach((name) => fs.rmSync(path.join(dataDir, name), { force: true }));
}

/** The last analysis file of the config's app, or null (with a note why). */
function lastAnalysisFile(config) {
  let project = config.analyze.project;
  try {
    project = project || pickProject(config.analyze.root, null).name;
  } catch (error) {
    noteOnce(`neo-docs: the Bundle page has no data. ${error.message}`);
    return null;
  }
  const file = path.join(analysisFolder(config.file, project), REPORT_NAME);
  if (fs.existsSync(file)) return file;
  noteOnce(`neo-docs: the Bundle page has no data yet. Run neo-docs analyze to make it (${project}).`);
  return null;
}

/**
 * Dev: the head HTML for the Bundle page, and data/bundle.js up to date. '' when it is off or there is no analysis.
 * @param {{ file: string, data: string, analyze: { isEnabled: boolean, project: string | null, root: string } }} config
 * @returns {string}
 */
function devBundleHead(config) {
  const dataDir = path.dirname(config.data);
  const file = config.analyze.isEnabled ? lastAnalysisFile(config) : null;
  if (!file) { removeBundleData(dataDir); return ''; }
  writeBundleData(dataDir, fs.readFileSync(file, 'utf8'));
  return `\n<meta name="${BUNDLE_FILES.meta}" content="data/${BUNDLE_FILES.script}">`;
}

/**
 * Build: runs the analysis when it is on, and writes its data files into the data folder of the site.
 * A budget error does not stop the build (`neo-docs analyze` exits with 1 for CI).
 * @param {{ file: string, analyze: { isEnabled: boolean } }} config
 * @param {string} dataDir
 * @returns {Promise<boolean>} true when the site has the Bundle page
 */
async function addBuildBundle(config, dataDir) {
  if (!config.analyze.isEnabled) return false;
  if (!RUNS.has(config.file)) {
    const result = runAnalysis({ configFile: config.file, isQuiet: true });
    (await summaryLines(result.report, { file: result.file, base: process.cwd() })).forEach((line) => console.log(line));
    RUNS.set(config.file, JSON.stringify(result.report));
  }
  writeBundleData(dataDir, RUNS.get(config.file));
  return true;
}

module.exports = { devBundleHead, addBuildBundle, writeBundleData, removeBundleData, BUNDLE_FILES };
