/**
 * Starts a second `neo-docs dev` for the quality check: on its own port, with the scratch config
 * and site, and `--shell-only`, so it does not touch the preview inputs of the main dev server.
 * It keeps the log lines, so the check can count what ran ("quality: lint 1 file (delta)").
 */
const path = require('path');
const { spawn } = require('child_process');

const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');

function startQualityServer({ configFile, siteRoot, port }) {
  const lines = [];
  const child = spawn(process.execPath, [CLI, 'dev', '--port', String(port), '--site', siteRoot, '--shell-only', '--config', configFile], {
    cwd: path.join(__dirname, '../../../../..'), stdio: ['ignore', 'pipe', 'pipe'],
  });
  let rest = '';
  const keep = (chunk) => {
    const text = rest + chunk;
    const parts = text.split('\n');
    rest = parts.pop();
    lines.push(...parts);
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  return {
    lines,
    /** The index of the next log line: count from here after a change. */
    mark: () => lines.length,
    /** The log lines from `from` that match. */
    linesSince: (from, pattern) => lines.slice(from).filter((line) => pattern.test(line)),
    /** Waits until a line from `from` matches. Resolves with the line. */
    waitForLine(pattern, from = 0, timeout = 240000) {
      const started = Date.now();
      return new Promise((resolve, reject) => {
        const timer = setInterval(() => {
          const found = lines.slice(from).find((line) => pattern.test(line));
          if (found) { clearInterval(timer); resolve(found); return; }
          if (Date.now() - started > timeout) {
            clearInterval(timer);
            reject(new Error(`no log line ${pattern} in ${timeout / 1000} s; last: ${lines.slice(-3).join(' / ')}`));
          }
        }, 100);
      });
    },
    stop() { child.kill(); },
  };
}

module.exports = { startQualityServer };
