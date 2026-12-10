#!/usr/bin/env node
/**
 * Runs the cold extract (extract/main.cjs, a new process each time) several times and prints the
 * median of each phase, of the wall time and of the peak memory. See docs/PERFORMANCE.md.
 *
 * Usage: node prototype/tools/profile/bench-extract.cjs [--runs 5] [--config <file>] [--json] [--budget]
 * (or `npm run bench`). The data goes to a temporary folder, so the dev server data is not touched.
 * --budget: exit code 1 when the median is over BUDGET (for CI; the budgets are for the trial library).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { readConfig, ROOT } = require('../../../preview/tools/read-config.cjs');

const EXTRACT_MAIN = path.join(__dirname, '../extract/main.cjs');
/** Generous budgets for a library like the trial (about 400 source files): about 3 and 2 times today. */
const BUDGET = { wallMs: 6000, peakMemoryMb: 1200 };

const median = (values) => {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};

function optionOf(name, fallback) {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
}

/** One run: `{ wallMs, report }` (report: phase-timer.cjs). */
function runOnce(config, folder) {
  const profileFile = path.join(folder, 'profile.jsonl');
  fs.rmSync(profileFile, { force: true });
  const started = Date.now();
  execFileSync(process.execPath, [EXTRACT_MAIN, config.libraryRoot, config.sourceDir, path.join(folder, 'data'), config.file], {
    cwd: ROOT, stdio: 'ignore', env: { ...process.env, NEO_DOCS_PROFILE: '', NEO_DOCS_PROFILE_FILE: profileFile },
  });
  const wallMs = Date.now() - started;
  return { wallMs, report: JSON.parse(fs.readFileSync(profileFile, 'utf8').trim().split('\n').pop()) };
}

/** Median phase table of several runs. */
function benchExtract({ runs = 5, config = readConfig() } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-bench-'));
  try {
    const results = Array.from({ length: runs }, () => runOnce(config, folder));
    const phaseNames = results[0].report.phases.map((phase) => phase.name);
    const phaseMs = (name) => median(results.map((result) => (result.report.phases.find((phase) => phase.name === name) || { ms: 0 }).ms));
    return {
      runs,
      wallMs: median(results.map((result) => result.wallMs)),
      extractMs: median(results.map((result) => result.report.totalMs)),
      peakMemoryMb: median(results.map((result) => result.report.peakMemoryMb)),
      phases: phaseNames.map((name) => ({ name, ms: phaseMs(name) })),
    };
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

if (require.main === module) {
  const result = benchExtract({ runs: Number(optionOf('runs', 5)) });
  if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 1));
  else {
    console.log(`cold extract, median of ${result.runs} runs on ${os.cpus()[0].model}, node ${process.version}`);
    console.log(`  wall time (new process)              ${String(result.wallMs).padStart(7)} ms`);
    console.log(`  extract (after module load)          ${String(result.extractMs).padStart(7)} ms`);
    console.log(`  peak memory                          ${String(result.peakMemoryMb).padStart(7)} MB`);
    result.phases.forEach((phase) => console.log(`  ${phase.name.padEnd(36)} ${String(phase.ms).padStart(7)} ms`));
  }
  const over = Object.keys(BUDGET).filter((key) => result[key] > BUDGET[key]);
  if (process.argv.includes('--budget') && over.length) {
    console.log(`bench: over budget: ${over.map((key) => `${key} ${result[key]} > ${BUDGET[key]}`).join(', ')}`);
    process.exitCode = 1;
  }
}

module.exports = { benchExtract, median, BUDGET };
