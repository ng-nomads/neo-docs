#!/usr/bin/env node
/**
 * Quality check (lint, tests, coverage, format on save, build reports). It needs no running
 * server: it makes a scratch copy of the library (quality-scratch.cjs) and starts its own
 * `neo-docs dev --shell-only` on PORT with a temporary config (quality-server.cjs). It proves:
 * the first full run; one saved component file lints and tests only its own files (it counts
 * them); the page updates in place; format on save writes once and does not loop; the build
 * reads the CI reports with the same bytes twice; quality off shows nothing.
 * Usage: node prototype/tools/checks/live-checks/quality/run-quality.cjs [--keep]
 */
const fs = require('fs');
const path = require('path');
const { chromium, makeReport } = require('../live-browser.cjs');
const { makeScratch } = require('./quality-scratch.cjs');
const { startQualityServer } = require('./quality-server.cjs');
const { checkBuildReports } = require('./quality-build.cjs');
const { checkPageUpdates, checkQualityOff } = require('./quality-page.cjs');
const { findFiles } = require('../../../quality/run/library-paths.cjs');
const { storeFolderOf } = require('../../../quality/run/quality-store.cjs');
const { PREFIX } = require('../library-names.cjs');

const PORT = 8897;
const ENTRY = `${PREFIX}-accordion-divider`;
const COMPONENT = 'atoms/accordion-divider/accordion-divider.component';
const QUALITY_ON = { lint: { enabled: true }, tests: { enabled: true, coverage: true } };
const report = makeReport();
const countOf = (line, pattern) => Number((line.match(pattern) || [])[1]);

async function checkFirstRun(server, scratch) {
  const lint = await server.waitForLine(/^quality: lint \d+ files \(full\)/);
  const tests = await server.waitForLine(/^quality: tests \d+ specs \(full\)/);
  const projectSpecs = findFiles(path.join(scratch.libraryRoot, 'projects'), /\.spec\.ts$/).length;
  report.check('first run lints every file', countOf(lint, /lint (\d+) files/) > 100, lint);
  report.check('first run runs every spec with coverage', countOf(tests, /tests (\d+) specs/) === projectSpecs, `${tests}; ${projectSpecs} spec files`);
  const store = path.join(storeFolderOf(scratch.libraryRoot), 'coverage.json');
  report.check('coverage of the full run is saved', fs.existsSync(store) && Object.keys(JSON.parse(fs.readFileSync(store, 'utf8')).files).length > 100);
}

async function checkDelta(server, scratch) {
  const from = server.mark();
  fs.appendFileSync(path.join(scratch.sourceDir, `${COMPONENT}.ts`), '\nexport const neoDocsQualityCheck = 1;\n');
  const tests = await server.waitForLine(/^quality: tests \d+ specs? \(delta\)/, from);
  const lint = server.linesSince(from, /^quality: lint/);
  report.check('a saved component file lints that file only', lint.length === 1 && /lint 1 file \(delta\)/.test(lint[0]), lint.join(' / '));
  report.check('a saved component file runs the spec of its folder only', /tests 1 spec \(delta\)/.test(tests), tests);
  return { lintLine: lint[0], testLine: tests };
}

async function checkFormatOnSave(server, scratch) {
  let from = server.mark();
  scratch.writeConfig({ ...QUALITY_ON, format: { onSave: true } });
  await server.waitForLine(/^quality: tests up to date|^quality: tests \d+ spec/, from);
  const file = path.join(scratch.sourceDir, `${COMPONENT}.ts`);
  from = server.mark();
  fs.appendFileSync(file, 'export const neoDocsFormatCheck   =   "spaced"\n');
  await server.waitForLine(/^quality: tests \d+ specs? \(delta\)/, from);
  await new Promise((resolve) => setTimeout(resolve, 4000));
  const formatted = server.linesSince(from, /^quality: formatted/);
  const lintRuns = server.linesSince(from, /^quality: lint/);
  const text = fs.readFileSync(file, 'utf8');
  report.check('format on save formats the saved file', text.includes("export const neoDocsFormatCheck = 'spaced';"), formatted.join(' / '));
  report.check('format writes once and does not loop', formatted.length === 1 && lintRuns.length === 1, `${formatted.length} format write, ${lintRuns.length} lint run`);
}

async function runChecks(browser, server, scratch) {
  await checkFirstRun(server, scratch);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const delta = await checkPageUpdates(page, { report, port: PORT, entry: ENTRY, server, scratch, runDelta: () => checkDelta(server, scratch) });
  console.log(`delta: ${delta.lintLine}; ${delta.testLine}`);
  await checkFormatOnSave(server, scratch);
  const testReport = path.join(storeFolderOf(scratch.libraryRoot), 'last-test-report.json');
  const build = checkBuildReports({ scratch, testReport, componentFile: path.join(scratch.sourceDir, `${COMPONENT}.ts`) });
  const entry = build.library.entries.find((one) => one.id === ENTRY);
  report.check('the build reads the CI reports', build.library.quality?.source === 'reports' && entry.quality?.lint?.warnings === 1 && entry.quality?.tests?.passed > 0, JSON.stringify(entry.quality));
  report.check('the build gives the same bytes twice', build.isSame, `${build.files} files`);
  await checkQualityOff(page, { report, port: PORT, entry: ENTRY, scratch });
}

(async () => {
  const scratch = makeScratch();
  scratch.writeConfig(QUALITY_ON);
  const server = startQualityServer({ configFile: scratch.configFile, siteRoot: scratch.siteRoot, port: PORT });
  const browser = await chromium.launch();
  try {
    await runChecks(browser, server, scratch);
  } catch (error) {
    report.check('quality check', false, error.message.split('\n')[0]);
  } finally {
    await browser.close();
    server.stop();
    if (!process.argv.includes('--keep')) scratch.remove();
  }
  report.done();
})();
