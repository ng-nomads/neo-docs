#!/usr/bin/env node
/**
 * Static build check. Runs `neo-docs build` into .cache/live-checks/site, serves that folder with a
 * plain static server (static-server.cjs: no CORS header, no dev code), and opens
 * `#/nn-button/overview` in a cold browser. Checks: hashed assets, no request to another host,
 * no dev request, the live stage and every frame render, the icon shows its glyph at once, no
 * page or console errors, the saved note layout is in the site data, the inventory is a hashed
 * asset named by its meta tag (loaded only when needed), and the layout editor
 * (dev only) is in no output file and not on the page, and no output file names the home folder,
 * the workspace root or the tmp folder of the build machine.
 * Usage: node prototype/tools/checks/live-checks/static-build/run-build-check.cjs
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium, OUT, makeReport } = require('../live-browser.cjs');
const { probeScript } = require('../icon-font/frame-probe.cjs');
const { startStaticServer } = require('./static-server.cjs');
const { findForbidden, findMachinePaths } = require('../../../cli/site-build/build-site.cjs');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');
const { readLayout } = require('../../../../../preview/tools/generate/layout-file.cjs');
const { PREFIX } = require('../library-names.cjs');

const SITE = path.join(OUT, 'site');
const PORT = Number(process.env.BUILD_CHECK_PORT || 8899);
const BASE = `http://localhost:${PORT}/`;
const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');
const report = makeReport();

function buildSite() {
  const started = Date.now();
  try {
    execFileSync(process.execPath, [CLI, 'build', '--out', SITE], { stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    throw new Error(`neo-docs build failed: ${String(error.stdout || '').trim().split('\n').slice(-3).join(' / ')}`);
  }
  const assets = fs.readdirSync(path.join(SITE, 'assets'));
  const hashed = assets.filter((name) => /\.[0-9a-f]{10}\.(js|css)$/.test(name));
  report.check('neo-docs build writes hashed js and css assets', hashed.some((name) => name.endsWith('.js')) && hashed.some((name) => name.endsWith('.css')), `${hashed.length} files, ${((Date.now() - started) / 1000).toFixed(1)} s`);
}


/** The layout file is baked into the site data; the editor is not in the output, not on the page. */
async function checkLayout(page) {
  const baked = await page.evaluate(() => JSON.stringify(window.NEO_LAYOUT ?? null));
  report.check('the saved note layout is baked into the site data', baked === JSON.stringify(readLayout(readConfig().layout)), baked.slice(0, 60));
  const forbidden = findForbidden(SITE);
  const onPage = await page.evaluate(() => !!document.querySelector('[data-act="edit-layout"]') || 'neoDocsDev' in window || !!document.querySelector('script[src*="layout-edit"], script[src*="dev-client"]'));
  const leaks = findMachinePaths(SITE);
  report.check('no absolute path of the build machine in the output (home, workspace root, tmp)', !leaks.length, leaks.slice(0, 2).join(' '));
  report.check('no layout editor or dev code in the output', !forbidden.length && !onPage, forbidden.slice(0, 2).join(' '));
}

/** The inventory is no page script: a hashed asset that a meta tag names, loaded when the shell needs it. */
async function checkInventory(page) {
  const url = await page.evaluate(() => (document.querySelector('meta[name="neo-data-inventory"]') || {}).content || '');
  const isScript = url && await page.evaluate(async (src) => (await (await fetch(src)).text()).startsWith('window.NEO_INVENTORY = '), url);
  const isHashed = /^assets\/inventory\.[0-9a-f]{10}\.js$/.test(url);
  const isDataClean = !fs.existsSync(path.join(SITE, 'data/inventory.js')) && fs.existsSync(path.join(SITE, 'data/inventory.json'));
  report.check('the inventory is a hashed asset named by its meta tag (data/inventory.json kept for tools)', isHashed && isScript && isDataClean, url || 'no meta tag');
}

async function checkPage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(probeScript);
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`${BASE}#/${PREFIX}-button/overview`);
  await page.waitForSelector('.stage[data-live-status="ok"]', { timeout: 20000 });
  await page.waitForFunction(() => [...document.querySelectorAll('[data-ex-frame]')].every((frame) => frame.dataset.status), null, { timeout: 20000 });
  const stage = page.frames().find((frame) => frame.url().includes('entry=ButtonComponent'));
  await stage.waitForFunction(() => window.__iconProbe && window.__iconProbe.glyphAt > 0, null, { timeout: 10000 });
  const probe = await stage.evaluate(() => window.__iconProbe);
  const remote = requests.filter((url) => /^https?:/.test(url) && !url.startsWith(BASE));
  report.check('every request goes to the static server (no font host)', remote.length === 0, remote.slice(0, 3).join(' '));
  report.check('no dev request (no __neo-docs, no event stream)', !requests.some((url) => url.includes('__neo-docs')));
  report.check('the stage shows the live component', (await page.getAttribute('.stage', 'data-live-status')) === 'ok');
  report.check('the stage icon shows its glyph, never the ligature text', probe.glyphAt > 0 && probe.overflowAtEnd <= 1, `icon "${probe.text}"`);
  report.check('no page or console errors', !errors.length, errors.slice(0, 2).join(' | '));
  await checkLayout(page);
  await checkInventory(page);
  await context.close();
}

(async () => {
  buildSite();
  const server = await startStaticServer(SITE, PORT);
  const browser = await chromium.launch();
  try {
    await checkPage(browser);
  } finally {
    await browser.close();
    server.close();
  }
  report.done();
})().catch((error) => { console.log(`FAIL  static build check: ${error.message}`); process.exitCode = 1; });
