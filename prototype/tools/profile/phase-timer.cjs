/**
 * Phase timer of neo-docs (docs/PERFORMANCE.md). It is off by default and then costs nothing.
 * Turn it on with the environment variable NEO_DOCS_PROFILE=1: each process prints one table of
 * its phases to stderr when it calls print(). NEO_DOCS_PROFILE_FILE=<file> also appends one JSON
 * line per print, so a script (bench-extract.cjs) or CI can compare runs.
 *
 * A phase can run many times (one per entry, for example): the table shows the sum and the count.
 * A nested phase has a name with " > " (for example "entries > stories"); its time is also in its parent.
 */
const fs = require('fs');
const { performance } = require('perf_hooks');

const isProfileOn = () => Boolean(process.env.NEO_DOCS_PROFILE || process.env.NEO_DOCS_PROFILE_FILE);
const toMegabytes = (bytes) => Math.round(bytes / (1024 * 1024));
/** The highest resident memory of this process so far, in MB (maxRSS is in kilobytes). */
const peakMemory = () => Math.round(process.resourceUsage().maxRSS / 1024);

/** Runs `run` and gives its time to `add(name, ms)`. A promise is timed until it settles. */
function timeRun(add, name, run) {
  const started = performance.now();
  let result;
  try {
    result = run();
  } catch (error) {
    add(name, performance.now() - started);
    throw error;
  }
  if (result && typeof result.then === 'function') return result.finally(() => add(name, performance.now() - started));
  add(name, performance.now() - started);
  return result;
}

/** The table text of one report, with the extra values (run number, program case) in the title line. */
function formatTable(title, result, extra) {
  const notes = Object.entries(extra).map(([key, value]) => `, ${key} ${value}`).join('');
  const lines = result.phases.map((phase) => `  ${phase.name.padEnd(36)} ${String(phase.ms).padStart(7)} ms ${String(phase.calls).padStart(5)}x ${String(phase.memoryMb).padStart(6)} MB`);
  return `neo-docs profile: ${title}, ${result.totalMs} ms (process ${result.processMs} ms), peak memory ${result.peakMemoryMb} MB${notes}\n${lines.join('\n')}\n`;
}

function reportOf(title, phases, startedAt) {
  return {
    title,
    totalMs: Math.round(performance.now() - startedAt),
    processMs: Math.round(process.uptime() * 1000),
    peakMemoryMb: peakMemory(),
    phases: [...phases.values()].map((phase) => ({ name: phase.name, ms: Math.round(phase.milliseconds), calls: phase.calls, memoryMb: phase.memory })),
  };
}

function createPhaseTimer(title) {
  const phases = new Map();
  let startedAt = performance.now();

  function add(name, milliseconds) {
    const phase = phases.get(name) || { name, milliseconds: 0, calls: 0, memory: 0 };
    phase.milliseconds += milliseconds;
    phase.calls += 1;
    phase.memory = toMegabytes(process.memoryUsage.rss());
    phases.set(name, phase);
  }

  /** Runs `run` and adds its time to the phase. Off: it only runs it. */
  const measure = (name, run) => (isProfileOn() ? timeRun(add, name, run) : run());

  /** The numbers so far: `{ title, totalMs, processMs, peakMemoryMb, phases: [{ name, ms, calls, memoryMb }] }`. */
  const report = () => reportOf(title, phases, startedAt);

  /** Prints the table (stderr) and appends the JSON line. Nothing when the timer is off. */
  function print(extra = {}) {
    if (!isProfileOn()) return;
    const result = { ...report(), ...extra };
    process.stderr.write(formatTable(title, result, extra));
    if (process.env.NEO_DOCS_PROFILE_FILE) fs.appendFileSync(process.env.NEO_DOCS_PROFILE_FILE, `${JSON.stringify(result)}\n`);
  }

  /** Starts a new run (the extract worker of `neo-docs dev` keeps one timer for many runs). */
  function reset() {
    phases.clear();
    startedAt = performance.now();
  }

  return { measure, add, report, print, reset };
}

/** The timer of the extract: every extract module adds its phases to this one. */
const extractTimer = createPhaseTimer('extract');

module.exports = { createPhaseTimer, extractTimer, isProfileOn, peakMemory };
