#!/usr/bin/env node
/**
 * Runs every live check in a row and prints a short pass/fail table. Run it after any change to
 * the preview app, the live session or the stage. Needs `neo-docs dev` on BASE
 * (http://localhost:8888/) and the library Storybook (http://localhost:6006/); it starts neither.
 * The static build check builds the site into .cache/live-checks/site and serves it on :8899 itself.
 * The quality check copies the library into .cache/live-checks/quality and runs its own dev server on :8897.
 * The multi-library check runs its own dev server for trial-multi/ on a free port.
 * The multi-library builds check builds the fixture (one site, --split, --cache, two preview groups)
 * into .cache/live-checks/library-builds and serves it on :8896 itself.
 * The bundle page check runs neo-docs analyze on examples/demo-app and its own dev server on a free port.
 * Usage: node prototype/tools/checks/live-checks/run-all.cjs (or npm run checks)
 * Exit code 1 when one suite fails. The FAIL lines of each suite are printed under the table.
 */
const path = require('path');
const { spawnSync } = require('child_process');

const TOOLS = path.join(__dirname, '../..');
const SUITES = [
  { name: 'text input in the stage', script: 'checks/live-checks/pages/check-text-input.cjs' },
  { name: 'Storybook pixel compare', script: 'checks/live-checks/screenshots/compare-storybook.cjs' },
  { name: 'interaction parity', script: 'checks/live-checks/parity/run-parity.cjs' },
  { name: 'snippet compile check', script: 'checks/compile-check/run-compile-check.cjs' },
  { name: 'examples in the site', script: 'checks/live-checks/pages/check-examples.cjs' },
  { name: 'examples compile', script: 'checks/compile-check/run-examples-compile.cjs' },
  { name: 'neo-docs check', script: 'checks/check-docs.cjs', args: ['--no-compile'] },
  { name: 'icon font', script: 'checks/live-checks/icon-font/run-icon-font.cjs' },
  { name: 'dev reload', script: 'checks/live-checks/dev-reload/run-dev-reload.cjs' },
  { name: 'layout edit', script: 'checks/live-checks/layout-edit/run-layout-edit.cjs' },
  { name: 'static build', script: 'checks/live-checks/static-build/run-build-check.cjs' },
  { name: 'multi-library builds', script: 'checks/live-checks/library-builds/run-library-builds.cjs' },
  { name: 'quality', script: 'checks/live-checks/quality/run-quality.cjs' },
  { name: 'menu groups', script: 'checks/live-checks/groups/run-groups.cjs' },
  { name: 'header menus and search', script: 'checks/live-checks/header/run-header.cjs' },
  { name: 'render sweep', script: 'checks/live-checks/sweep/run-sweep-check.cjs' },
  { name: 'dashboard and tree', script: 'checks/live-checks/dashboard/run-dashboard.cjs' },
  { name: 'guides and diagrams', script: 'checks/live-checks/guides/run-guides.cjs' },
  { name: 'multi-library site', script: 'checks/live-checks/multi-library/run-multi-library.cjs' },
  { name: 'bundle page', script: 'checks/live-checks/bundle/run-bundle.cjs' },
];

/**
 * "12/18 checks passed" from the suite output, the compile check's "n of 169 snippets fail" lines,
 * or the "neo-docs check: 8 examples, 2 pattern pages, 0 errors, 0 warnings" line.
 */
function countsOf(output) {
  const checks = output.match(/(\d+)\/(\d+) checks passed/);
  if (checks) return `${checks[1]}/${checks[2]}`;
  const docs = output.match(/neo-docs check: (\d+) examples, \d+ pattern pages, (\d+) errors/);
  if (docs) return `${Number(docs[1]) - Math.min(Number(docs[1]), Number(docs[2]))}/${docs[1]}`;
  const failing = [...output.matchAll(/(\d+) of (\d+) snippets fail/g)];
  if (!failing.length) return '-';
  const total = failing.reduce((sum, match) => sum + Number(match[2]), 0);
  const failed = failing.reduce((sum, match) => sum + Number(match[1]), 0);
  return `${total - failed}/${total}`;
}

function runSuite(suite) {
  const started = Date.now();
  const result = spawnSync(process.execPath, [suite.script, ...(suite.args || [])], { cwd: TOOLS, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  const failures = output.split('\n').filter((line) => /^FAIL\b|: error: /.test(line));
  if (result.status !== 0 && !failures.length) failures.push(output.trim().split('\n').slice(-3).join(' / '));
  return { ...suite, isOk: result.status === 0, counts: countsOf(output), seconds: Math.round((Date.now() - started) / 1000), failures };
}

const pad = (text, width) => String(text).padEnd(width);
const results = SUITES.map((suite) => {
  process.stdout.write(`running ${suite.name}...\n`);
  return runSuite(suite);
});

console.log(`\n${pad('suite', 26)}${pad('result', 8)}${pad('checks', 9)}time`);
console.log('-'.repeat(48));
results.forEach((result) => console.log(`${pad(result.name, 26)}${pad(result.isOk ? 'PASS' : 'FAIL', 8)}${pad(result.counts, 9)}${result.seconds}s`));
results.filter((result) => result.failures.length).forEach((result) => {
  console.log(`\n${result.name}:`);
  result.failures.forEach((line) => console.log(`  ${line}`));
});
process.exitCode = results.every((result) => result.isOk) ? 0 : 1;
