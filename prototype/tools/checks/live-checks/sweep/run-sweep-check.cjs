#!/usr/bin/env node
/**
 * The "render sweep" suite of run-all.cjs: sweeps every entry (sweep-entries.cjs) and fails when
 * the number of entries that render (ok) drops below the baseline in sweep-baseline.json, or when
 * an error card does not use the friendly format (a reason in plain words, the raw error in a fold).
 * After a real improvement, raise the baseline: `--save` writes the new ok counts.
 * Usage: node prototype/tools/checks/live-checks/sweep/run-sweep-check.cjs [--save]
 */
const fs = require('fs');
const path = require('path');
const { makeReport, OUT } = require('../live-browser.cjs');
const { sweepEntries, printReport, countOf } = require('./sweep-entries.cjs');

const BASELINE_FILE = path.join(__dirname, 'sweep-baseline.json');

(async () => {
  const results = await sweepEntries();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify(results, null, 1));
  printReport(results);
  const okCount = countOf(results, 'ok');
  const categories = [...new Set(results.map((result) => result.category))].sort();
  const perCategory = Object.fromEntries(categories.map((category) => [category, countOf(results.filter((result) => result.category === category), 'ok')]));
  if (process.argv.includes('--save')) {
    fs.writeFileSync(BASELINE_FILE, `${JSON.stringify({ ok: okCount, perCategory }, null, 2)}\n`);
    console.log(`baseline saved: ok ${okCount}`);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
  const report = makeReport();
  report.check(`ok count ${okCount} >= baseline ${baseline.ok}`, okCount >= baseline.ok);
  Object.entries(baseline.perCategory || {}).forEach(([category, minimum]) => {
    report.check(`${category}: ok ${perCategory[category] ?? 0} >= ${minimum}`, (perCategory[category] ?? 0) >= minimum);
  });
  const unfriendly = results.filter((result) => !result.isFriendly).map((result) => result.id);
  report.check('every card uses the friendly format', !unfriendly.length, unfriendly.join(', '));
  report.check('every entry has a stable preview', results.every((result) => result.status !== 'none'), results.filter((result) => result.status === 'none').map((result) => result.id).join(', '));
  report.done();
})();
