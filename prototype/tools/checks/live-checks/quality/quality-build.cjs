/**
 * The build part of the quality check: `neo-docs build` reads quality.reports (made by CI) and
 * never runs lint or tests. It runs the build's data step (extraction with isBuild, the same
 * call as site-build/build-site.cjs) twice, into two folders, in child processes with the
 * scratch config, and compares the bytes: the same reports must give the same files.
 * The reports: a hand-made ESLint JSON report, and the Vitest JSON report of the last dev run.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const STEPS = path.join(__dirname, '../../../cli/library-steps.cjs');

/** Runs the build data step with `configFile` into `dataDir`. */
function runBuildDataStep(configFile, dataDir) {
  const script = `
    const { readConfig } = require(${JSON.stringify(path.join(__dirname, '../../../../../preview/tools/read-config.cjs'))});
    const { runExtraction } = require(${JSON.stringify(STEPS)});
    const config = readConfig();
    runExtraction({ ...config, data: ${JSON.stringify(path.join(dataDir, 'library.json'))}, sidecarData: null }, { isBuild: true }).catch((error) => { console.error(error.message); process.exit(1); });`;
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.mkdirSync(dataDir, { recursive: true });
  execFileSync(process.execPath, ['-e', script], { env: { ...process.env, NEO_DOCS_CONFIG: configFile }, stdio: 'ignore', cwd: path.join(__dirname, '../../../../..') });
}

/** The ESLint JSON report of one file: one warning at line 3. */
function writeLintReport(file, libraryFile) {
  const report = [{ filePath: libraryFile, errorCount: 0, warningCount: 1, messages: [{ ruleId: 'ci/report-rule', severity: 1, message: 'From the CI report', line: 3, column: 1 }] }];
  fs.writeFileSync(file, JSON.stringify(report));
}

/** The bytes of every file in a folder, by relative path. */
function readFolder(folder, base = folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? readFolder(file, base) : [[path.relative(base, file), fs.readFileSync(file).toString('base64')]];
  }).sort(([a], [b]) => a.localeCompare(b));
}

/**
 * @returns {{ isSame, library, files }} the library.json of the first build and its file count
 */
function checkBuildReports({ scratch, testReport, componentFile }) {
  const reports = path.join(path.dirname(scratch.configFile), 'reports');
  fs.mkdirSync(reports, { recursive: true });
  writeLintReport(path.join(reports, 'eslint.json'), componentFile);
  fs.copyFileSync(testReport, path.join(reports, 'vitest.json'));
  scratch.writeConfig({ reports: { lint: path.join(reports, 'eslint.json'), tests: path.join(reports, 'vitest.json') } });
  const first = path.join(reports, 'build-a');
  const second = path.join(reports, 'build-b');
  runBuildDataStep(scratch.configFile, first);
  runBuildDataStep(scratch.configFile, second);
  const isSame = JSON.stringify(readFolder(first)) === JSON.stringify(readFolder(second));
  return { isSame, library: JSON.parse(fs.readFileSync(path.join(first, 'library.json'), 'utf8')), files: readFolder(first).length };
}

module.exports = { checkBuildReports };
