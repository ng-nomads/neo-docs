#!/usr/bin/env node
/**
 * Icon font check. Opens `#/acme-button/overview` in a cold browser, then changes page twice
 * (to acme-text-input and back). For every preview frame with an icon it measures:
 * font requests of the frame, time from navigation to frame shown and to icon glyph, and how long
 * the ligature text ("save") or a blank icon was visible in a shown frame.
 * FAIL when a ligature is visible longer than one frame (16 ms), or when the glyph comes more
 * than 300 ms after the frame is shown.
 * Usage: node prototype/tools/checks/live-checks/icon-font/run-icon-font.cjs
 */
const { chromium, BASE, makeReport } = require('../live-browser.cjs');
const { probeScript } = require('./frame-probe.cjs');
const { readTimeline, printTimeline } = require('./icon-timeline.cjs');
const { PREFIX } = require('../library-names.cjs');

const MAX_LIGATURE_MS = 16;
const MAX_GLYPH_AFTER_SHOWN_MS = 300;
const PAGES = [`#/${PREFIX}-button/overview`, `#/${PREFIX}-text-input/overview`, `#/${PREFIX}-button/overview`];

const report = makeReport();

/** Font files and font stylesheets, with the frame that asked for them. */
function recordFontRequests(page) {
  const requests = [];
  page.on('requestfinished', async (request) => {
    const url = request.url();
    if (request.resourceType() !== 'font' && !/\.(woff2?|ttf|otf)(\?|$)|fonts\.googleapis\.com/.test(url)) return;
    const sizes = await request.sizes().catch(() => ({ responseBodySize: 0 }));
    requests.push({ url, frame: request.frame(), bytes: sizes.responseBodySize, at: Date.now() });
  });
  return requests;
}

async function openPage(page, hash, isFirst) {
  const navigationAt = isFirst
    ? (await page.goto(`${BASE}${hash}`), await page.evaluate(() => performance.timeOrigin))
    : await page.evaluate((next) => { const at = performance.timeOrigin + performance.now(); location.hash = next; return at; }, hash);
  await page.waitForSelector('#page h1');
  await page.waitForTimeout(400);
  return navigationAt;
}

function checkFrames(rows, label) {
  const withIcon = rows.filter((row) => row.iconAt);
  report.check(`${label}: at least one frame shows an icon`, withIcon.length > 0, `${withIcon.length} of ${rows.length} frames`);
  for (const row of withIcon) {
    report.check(`${label} ${row.kind}: the frame is shown`, row.isShown);
    report.check(`${label} ${row.kind}: no ligature text or blank icon in a shown frame`, row.ligatureMs <= MAX_LIGATURE_MS, `${Math.round(row.ligatureMs)} ms visible, text "${row.text}"`);
    report.check(`${label} ${row.kind}: glyph within ${MAX_GLYPH_AFTER_SHOWN_MS} ms after the frame is shown`, row.glyphAfterShownMs <= MAX_GLYPH_AFTER_SHOWN_MS, `${Math.round(row.glyphAfterShownMs)} ms`);
  }
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await context.addInitScript(probeScript);
  const page = await context.newPage();
  const requests = recordFontRequests(page);
  for (const [at, hash] of PAGES.entries()) {
    const navigationAt = await openPage(page, hash, at === 0);
    const label = `${at === 0 ? 'cold' : 'page change'} ${hash}`;
    const rows = await readTimeline(page, navigationAt, requests);
    printTimeline(label, rows, requests);
    checkFrames(rows, label);
  }
  await browser.close();
  report.done();
})();
