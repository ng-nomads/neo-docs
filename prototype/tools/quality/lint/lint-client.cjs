/**
 * Starts the lint worker (lint-worker.cjs) in the library root and sends it requests.
 * One worker per dev session; stop() ends it. A request after the worker died starts a new one.
 */
const path = require('path');
const { fork } = require('child_process');

const WORKER = path.join(__dirname, 'lint-worker.cjs');

/** Settles the waiting request of a worker reply. */
function answerRequest(waiting, reply) {
  const request = waiting.get(reply.id);
  if (!request) return;
  waiting.delete(reply.id);
  if (reply.error) request.reject(new Error(reply.error));
  else request.resolve(reply);
}

/**
 * @param options.libraryRoot the working folder of the worker
 * @param options.configFile the ESLint config file (null: ESLint finds eslint.config.* itself)
 * @param options.cacheLocation the ESLint cache file (under neo-docs/.cache)
 */
function startLintWorker({ libraryRoot, configFile, cacheLocation }) {
  const waiting = new Map();
  let child = null;
  let nextId = 1;

  function startChild() {
    child = fork(WORKER, [JSON.stringify({ configFile, cacheLocation })], { cwd: libraryRoot, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    let log = '';
    child.stderr.on('data', (chunk) => { log = (log + chunk).slice(-2000); });
    child.on('message', (reply) => answerRequest(waiting, reply));
    child.on('exit', (code) => {
      child = null;
      waiting.forEach((request) => request.reject(new Error(`the lint worker stopped (code ${code}). ${log.trim().split('\n').slice(-3).join(' ')}`)));
      waiting.clear();
    });
  }

  function send(request) {
    if (!child) startChild();
    const id = nextId++;
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      child.send({ id, ...request });
    });
  }

  return {
    /** Lints files or globs (library-relative). Resolves with ESLint results. */
    lint: (targets) => send({ kind: 'lint', targets }).then((reply) => reply.results),
    /** Resolves with { text, steps }: the formatted text of `file`. */
    format: (file, text) => send({ kind: 'format', file, text }),
    stop() {
      if (child) child.kill();
      child = null;
    },
  };
}

module.exports = { startLintWorker };
