/**
 * Starts the multi-library test site for the check: `neo-docs dev --shell-only` with
 * trial-multi/neo-docs.config.json on a free port (so it runs next to the main dev server on :8888
 * and a manual `npm run dev:multi` on :8890). It waits until the site index answers.
 */
const net = require('net');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { prepareMultiSite } = require('./multi-site.cjs');

const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');
const ROOT = path.join(__dirname, '../../../../..');

/** A port that no process uses now. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

const statusOf = (url) => new Promise((resolve) => {
  http.get(url, (response) => { response.resume(); resolve(response.statusCode); }).on('error', () => resolve(0));
});

async function waitForSite(base, child, timeout = 180000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (child.exitCode !== null) throw new Error(`the dev server stopped (exit ${child.exitCode})`);
    if ((await statusOf(`${base}data/site.js`)) === 200) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`the multi-library site did not answer in ${timeout / 1000} s`);
}

/**
 * Starts the server. Returns its address and a stop function.
 *
 * @returns {Promise<{ base: string, log: string[], stop: () => void }>}
 */
async function startMultiServer() {
  const { configFile, siteRoot } = prepareMultiSite();
  const port = await freePort();
  const log = [];
  const child = spawn(process.execPath, [CLI, 'dev', '--port', String(port), '--site', siteRoot, '--shell-only', '--config', configFile], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => log.push(String(chunk)));
  child.stderr.on('data', (chunk) => log.push(String(chunk)));
  const base = `http://localhost:${port}/`;
  const stop = () => { if (child.exitCode === null) child.kill(); };
  try {
    await waitForSite(base, child);
  } catch (error) {
    stop();
    throw new Error(`${error.message}; last log: ${log.join('').trim().split('\n').slice(-3).join(' / ')}`);
  }
  return { base, log, stop };
}

module.exports = { startMultiServer };
