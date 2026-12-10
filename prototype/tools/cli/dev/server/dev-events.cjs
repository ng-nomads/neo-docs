/**
 * The dev status and the server-sent events to the shell (`/__neo-docs/events`).
 * Jobs: 'library' (extraction and generated inputs) and 'preview' (the Angular watch build).
 * A change of one library .ts file gives new data AND a new preview. The shell must reload once,
 * so updates are merged: they go out when no job runs and nothing changed for QUIET_MS.
 * Events: { type: 'status', state: 'building' | 'ready' | 'error', errors }
 *         { type: 'update', data, preview, fonts, layout }   (what to reload)
 *         { type: 'quality', state: 'running' | 'idle' | 'done', text, version }
 * Quality events go out at once and do not hold the other jobs: lint and tests can take a while,
 * and the shell shows their progress in the Quality line only.
 */
const QUIET_MS = 250;
const KEEP_ALIVE_MS = 15000;

function createDevEvents() {
  const clients = new Set();
  const running = new Set();
  const errorsByJob = new Map();
  const NOTHING = { data: false, preview: false, fonts: false, layout: false };
  let pending = { ...NOTHING };
  let quietTimer = null;
  let lastQuality = null;

  const send = (response, event) => response.write(`data: ${JSON.stringify(event)}\n\n`);
  const broadcast = (event) => clients.forEach((response) => send(response, event));
  const errors = () => [...errorsByJob.values()].flat();
  const statusEvent = () => ({ type: 'status', state: running.size ? 'building' : errors().length ? 'error' : 'ready', errors: errors() });

  function flush() {
    quietTimer = null;
    if (running.size) return;
    if (Object.values(pending).some(Boolean)) broadcast({ type: 'update', ...pending });
    pending = { ...NOTHING };
    broadcast(statusEvent());
  }

  function scheduleFlush() {
    clearTimeout(quietTimer);
    quietTimer = setTimeout(flush, QUIET_MS);
  }

  return {
    /** Keeps the response open as an event stream. The first event is the current status. */
    attach(request, response) {
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      clients.add(response);
      send(response, statusEvent());
      if (lastQuality && lastQuality.state === 'running') send(response, lastQuality);
      const keepAlive = setInterval(() => response.write(': keep-alive\n\n'), KEEP_ALIVE_MS);
      request.on('close', () => { clearInterval(keepAlive); clients.delete(response); });
    },
    start(job) {
      clearTimeout(quietTimer);
      if (!running.has(job)) { running.add(job); broadcast(statusEvent()); }
    },
    /** A job is done. `changes` says what it changed: { data, preview, fonts, layout }. */
    finish(job, changes = {}) {
      running.delete(job);
      errorsByJob.delete(job);
      pending = Object.fromEntries(Object.keys(NOTHING).map((key) => [key, pending[key] || !!changes[key]]));
      scheduleFlush();
    },
    /** A job failed: the shell shows the errors and keeps the last good output. */
    fail(job, list) {
      running.delete(job);
      errorsByJob.set(job, list);
      scheduleFlush();
    },
    /** Quality progress ("Linting 1 file…") or new quality data ('done' with its version). */
    quality(event) {
      lastQuality = { type: 'quality', ...event };
      broadcast(lastQuality);
    },
    isRunning: (job) => running.has(job),
    close() { clients.forEach((response) => response.end()); clients.clear(); },
  };
}

module.exports = { createDevEvents };
