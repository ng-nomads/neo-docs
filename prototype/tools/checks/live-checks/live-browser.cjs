/**
 * Shared set-up for the live preview checks: headless Chromium from the library repo's Playwright,
 * the prototype address and the shots folder. It does not start a server: serve prototype/ on
 * http://localhost:8888/ first (or set BASE).
 */
const path = require('path');

const { readConfig, CACHE } = require('../../../../preview/tools/read-config.cjs');

const CONFIG = readConfig();
/** Playwright comes from the library's node_modules: the checks add no install of their own. */
const { chromium } = require(path.join(CONFIG.libraryRoot, 'node_modules/playwright'));
const BASE = process.env.BASE || 'http://localhost:8888/';
const SHOTS = path.join(CACHE, 'shots');
const OUT = path.join(CACHE, 'live-checks');
const LIBRARY = require(CONFIG.data);

/** Waits until the stage on the page shows the live component (or its error card). */
async function waitForLive(page, timeout = 15000) {
  await page.waitForSelector('.stage[data-live-status]', { timeout });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

/** The live preview frame of the stage. */
const liveFrame = (page) => page.frameLocator('[data-live-frame]');

/** Fails the check run with a clear line, and keeps going so every check reports. */
function makeReport() {
  const results = [];
  return {
    check(name, isOk, detail = '') {
      results.push({ name, isOk });
      console.log(`${isOk ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
    },
    done() {
      const failed = results.filter((result) => !result.isOk).length;
      console.log(`${results.length - failed}/${results.length} checks passed`);
      process.exitCode = failed ? 1 : 0;
    },
  };
}

module.exports = { chromium, BASE, SHOTS, OUT, LIBRARY, waitForLive, liveFrame, makeReport };
