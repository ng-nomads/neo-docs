/**
 * Starts and talks to the extract worker (extract-worker.cjs) for `neo-docs dev`.
 * One run at a time is enough: the dev server queues its library jobs. After a failed run the
 * worker stops, so the next run starts with a new process and nothing kept (a safe state).
 * If the worker exits, every open run fails with the last lines of its stderr.
 */
const path = require('path');
const { fork } = require('child_process');
const { isProfileOn } = require('../../profile/phase-timer.cjs');

const WORKER = path.join(__dirname, 'extract-worker.cjs');
const ERROR_LINES = 6;

/** The first lines of a worker error: the message and the top of the stack. */
const headOf = (text) => text.trim().split('\n').slice(0, ERROR_LINES).join('\n');
/** The last lines of a crash: Node prints the error at the end of stderr. */
const tailOf = (text) => text.trim().split('\n').slice(-ERROR_LINES).join('\n');

/**
 * Starts one worker process with its own open runs, so a stopped process never fails the runs of
 * the next one. `onStop(current)` is called when the process exits.
 */
function startWorker(cwd, onStop) {
  const child = fork(WORKER, [], { cwd, stdio: ['ignore', 'ignore', 'pipe', 'ipc'], execArgv: ['--expose-gc'] });
  const current = { child, runs: new Map(), stderrTail: '' };
  child.stderr.on('data', (chunk) => {
    if (isProfileOn()) process.stderr.write(chunk);
    current.stderrTail = `${current.stderrTail}${chunk}`.slice(-8000);
  });
  child.on('message', ({ id, lines, error }) => {
    const run = current.runs.get(id);
    if (!run) return;
    current.runs.delete(id);
    if (!error) { run.resolve(lines); return; }
    child.kill();
    run.reject(new Error(`Extraction failed: ${headOf(error)}`));
  });
  child.on('exit', (code) => {
    onStop(current);
    const reason = tailOf(current.stderrTail || `the extract worker stopped (exit ${code})`);
    current.runs.forEach((run) => run.reject(new Error(`Extraction failed: ${reason}`)));
    current.runs.clear();
  });
  return current;
}

/** @param options.cwd the working folder of the worker (md paths in the data are relative to it) */
function createExtractWorker({ cwd }) {
  let worker = null;
  let nextId = 1;
  const onStop = (stopped) => { if (worker === stopped) worker = null; };

  /** @returns {Promise<string[]>} the output lines of one extract run */
  function extract(options) {
    if (!worker) worker = startWorker(cwd, onStop);
    const { child, runs } = worker;
    const id = nextId++;
    return new Promise((resolve, reject) => {
      runs.set(id, { resolve, reject });
      child.send({ type: 'extract', id, options });
    });
  }

  function stop() {
    if (worker) worker.child.kill();
    worker = null;
  }

  return { extract, stop };
}

module.exports = { createExtractWorker };
