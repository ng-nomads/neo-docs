#!/usr/bin/env node
/**
 * Bundle page check: runs `neo-docs analyze` on the sample app (examples/demo-app), starts its own
 * dev server (--shell-only, free port) for the sample library with the analysis, and checks the
 * page with the analyzer off and on, the tables, the treemap, the phone width and the page errors.
 * Needs `npm ci` in examples/ui-kit and examples/demo-app. Does not use the main dev server.
 * Usage: node prototype/tools/checks/live-checks/bundle/run-bundle.cjs
 */
const net = require('net');
const { chromium, makeReport } = require('../live-browser.cjs');
const { prepareSite, writeConfig, runAnalyze, startServer } = require('./bundle-site.cjs');
const { checkOff, checkPage, checkSort, checkTreemap, checkPhone } = require('./bundle-checks.cjs');

const report = makeReport();
/** Resources that a --shell-only site does not have (no sidecars, no preview build). */
const SHELL_ONLY_MISSING = /data\/sidecars\.js|preview\//;

const freePort = () => new Promise((resolve) => { const server = net.createServer().listen(0, () => { const { port } = server.address(); server.close(() => resolve(port)); }); });

async function runGroup(name, group) {
  try { await group(); } catch (error) { report.check(name, false, error.message.split('\n')[0]); }
}

(async () => {
  prepareSite();
  const analyzed = runAnalyze();
  report.check('neo-docs analyze runs on the sample app', analyzed.status === 0 && /initial\s+\d/.test(analyzed.output), analyzed.output.split('\n').find((line) => line.includes('initial  ')) || analyzed.output.slice(-200));
  const server = await startServer(await freePort());
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => { if (response.status() >= 400 && !SHELL_ONLY_MISSING.test(response.url())) errors.push(`${response.status()} ${response.url()}`); });
    writeConfig(false);
    await runGroup('off', () => checkOff(page, server.url, report));
    writeConfig(true);
    await runGroup('page', () => checkPage(page, server.url, report));
    await runGroup('sort', () => checkSort(page, report));
    await runGroup('treemap', () => checkTreemap(page, report));
    await runGroup('phone', () => checkPhone(browser, server.url, errors, report));
    report.check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
  } finally {
    await browser.close();
    server.stop();
  }
  report.done();
})();
