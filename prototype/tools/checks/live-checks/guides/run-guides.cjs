#!/usr/bin/env node
/**
 * Guides check: the library guides (README, CONTRIBUTING, docs/, PLAN.md 4.g) and the Mermaid
 * diagrams. Needs `neo-docs dev` on BASE. It checks the Guides menu and what it leaves out, the
 * index and a guide page, the diagrams (guide and component docs, parse error, dark theme), the
 * search of a guide heading (guides-pages.cjs), the narrow screen, the in-place dev reload of an
 * edited guide (the trial guide next to the config; it is put back after), and the static build
 * (guides-build.cjs).
 * Usage: node prototype/tools/checks/live-checks/guides/run-guides.cjs
 */
const fs = require('fs');
const path = require('path');
const { chromium, BASE, SHOTS, makeReport } = require('../live-browser.cjs');
const { checkMenu, checkIndexAndPage, checkDiagrams, checkComponentDocs, checkSearch, MERMAID_GUIDE } = require('./guides-pages.cjs');
const { checkStaticBuild } = require('./guides-build.cjs');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');

const report = makeReport();
const CONFIG_DIR = path.dirname(readConfig().file);

/** The 390 px screen: no Guides button (the menu sheet has a Guides part), no sideways scroll. */
async function checkNarrow(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE}#/guides/${MERMAID_GUIDE.slug}`);
  await page.waitForSelector('figure.diagram[data-state="drawn"] svg', { timeout: 20000 });
  const width = await page.evaluate(() => ({ page: document.scrollingElement.scrollWidth, main: document.getElementById('main').scrollWidth }));
  report.check('390 px: the guide page does not scroll sideways (a wide diagram scrolls in its box)', width.page <= 390 && width.main <= 390, JSON.stringify(width));
  await page.click('#navOpen');
  const sheet = await page.evaluate(() => ({ button: getComputedStyle(document.getElementById('guidesOpen')).display, link: !!document.querySelector('#navPanel .nav-switch [data-sheet="guides"]') }));
  report.check('390 px: the menu sheet has a Guides part; the header button is hidden', sheet.button === 'none' && sheet.link, JSON.stringify(sheet));
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(SHOTS, 'guides-390.png') });
  await page.close();
}

/** An edit of a guide reloads the open guide in place: same page (no reload), same scroll position. */
async function checkDevReload(browser) {
  if (!MERMAID_GUIDE.file.startsWith('{config}/')) { report.check('dev reload of a guide (needs a guide next to the config)', false, MERMAID_GUIDE.file); return; }
  const file = path.join(CONFIG_DIR, MERMAID_GUIDE.file.slice('{config}/'.length));
  const original = fs.readFileSync(file, 'utf8');
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(`${BASE}#/guides/${MERMAID_GUIDE.slug}`);
    await page.waitForFunction(() => /^ready /.test(document.documentElement.dataset.neoDev || ''), null, { timeout: 30000 });
    await page.evaluate(() => { window.__notReloaded = true; document.getElementById('main').scrollTop = 300; });
    const marker = `Edited by the guides check ${Date.now()}.`;
    fs.writeFileSync(file, `${original}\n${marker}\n`);
    await page.waitForFunction((text) => document.getElementById('guideBody')?.textContent.includes(text), marker, { timeout: 45000 });
    const after = await page.evaluate(() => ({ isSamePage: window.__notReloaded === true, top: document.getElementById('main').scrollTop }));
    report.check('dev: an edited guide changes in place (no page reload, scroll kept)', after.isSamePage && Math.abs(after.top - 300) <= 2, JSON.stringify(after));
  } finally {
    fs.writeFileSync(file, original);
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await checkMenu(page, report, BASE);
    await checkIndexAndPage(page, report, BASE);
    await checkDiagrams(page, report, BASE);
    await checkComponentDocs(page, report, BASE);
    await checkSearch(page, report, BASE);
    report.check('no page or console errors on the guide pages', !errors.length, errors.slice(0, 2).join(' | '));
    await page.close();
    await checkNarrow(browser);
    await checkDevReload(browser);
    await checkStaticBuild(browser, report);
  } finally {
    await browser.close();
  }
  report.done();
})().catch((error) => { console.log(`FAIL  guides check: ${error.message}`); process.exitCode = 1; });
