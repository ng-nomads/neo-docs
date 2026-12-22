#!/usr/bin/env node
/**
 * Throwaway screenshot runner. Drives the prototype with headless Playwright and saves .cache/shots/*.png:
 * every view at 1440 x 900, plus overview and playground at 1280, 1920 and 390 (phone) wide.
 * Usage: node prototype/tools/checks/live-checks/screenshots/take-shots.cjs [name ...]   (no names = all)
 * It does not start a server: serve prototype/ on http://localhost:8888/ first (or set BASE).
 */
const path = require('path');
const { chromium, BASE, SHOTS: OUT } = require('../live-browser.cjs');
const { SIZES, clipOf } = require('./shot-helpers.cjs');
const { SHOTS: SHOT_LIST } = require('./shot-list.cjs');
const only = process.argv.slice(2);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [name, [w, hash, steps, options = {}]] of Object.entries(SHOT_LIST)) {
    if (only.length && !only.includes(name)) continue;
    const [width, height] = SIZES[w];
    const phone = width < 600;
    const browserContext = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: options.scale || 1, isMobile: phone, hasTouch: phone, colorScheme: 'light' });
    const page = await browserContext.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    await page.goto(BASE + '?shot=' + name + hash);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector('.stage[data-live-status], .stage [data-mock]', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    await steps(page);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, name + '.png'), clip: await clipOf(page, options) });
    console.log('saved', name);
    await browserContext.close();
  }
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
