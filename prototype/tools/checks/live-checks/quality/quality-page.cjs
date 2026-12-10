/**
 * The page part of the quality check: the Quality line and the menu marker update in place over
 * the dev events (no page reload), the progress text shows while a run is busy, the details list
 * a failed test as file:line, and quality off shows nothing. It saves two screenshots.
 */
const fs = require('fs');
const path = require('path');
const { SHOTS } = require('../live-browser.cjs');

const SPEC = 'atoms/accordion-divider/accordion-divider.component.spec.ts';
const FAILING_TEST = `
describe('neo-docs quality check', () => {
  it('fails on purpose', () => {
    expect(1 + 1).toBe(3);
  });
});
`;

const lineText = (page) => page.evaluate(() => document.querySelector('.quality-line')?.textContent || '');
/** The quality markers of an entry in the header menu: it opens the menu at the group of the open page, counts, and closes it. */
async function menuMarkCount(page, entry) {
  await page.click('#navOpen');
  await page.waitForSelector(`.nav-link[data-id="${entry}"]`, { timeout: 10000 });
  const count = await page.locator(`.nav-link[data-id="${entry}"] .t-mark`).count();
  await page.keyboard.press('Escape');
  return count;
}
const appliedOf = (page) => page.evaluate(() => Number((document.documentElement.dataset.neoQuality || 'x 0').split(' ')[1]));

/** Records every progress text the line shows (window.neoQualityTexts). */
function recordStatus(page) {
  return page.evaluate(() => {
    window.neoQualityTexts = [];
    new MutationObserver(() => {
      const text = document.querySelector('.q-status')?.textContent;
      if (text && !window.neoQualityTexts.includes(text)) window.neoQualityTexts.push(text);
    }).observe(document.querySelector('#page'), { subtree: true, childList: true, characterData: true });
  });
}

/** Waits until the page applied more quality results than `count`. */
async function waitForResults(page, count) {
  await page.waitForFunction((before) => Number((document.documentElement.dataset.neoQuality || 'x 0').split(' ')[1]) > before, count, { timeout: 120000 });
}

async function openPage(page, { port, entry }) {
  await page.goto(`http://localhost:${port}/#/${entry}/overview`);
  await page.waitForSelector('.quality-line', { timeout: 30000 });
  await page.evaluate(() => { window.neoNoReload = true; });
  await recordStatus(page);
}

async function checkPageUpdates(page, { report, port, entry, server, scratch, runDelta }) {
  await openPage(page, { port, entry });
  report.check('the Quality line shows lint, tests and coverage', /Lint.*Tests.*passed.*Coverage.*% lines/.test(await lineText(page)), await lineText(page));
  let applied = await appliedOf(page);
  const delta = await runDelta();
  await waitForResults(page, applied);
  const texts = await page.evaluate(() => window.neoQualityTexts);
  report.check('the line shows the progress while it runs', texts.includes('Linting 1 file…') && texts.includes('Running 1 spec…'), texts.join(' | '));
  const specFile = path.join(scratch.sourceDir, SPEC);
  const original = fs.readFileSync(specFile, 'utf8');
  applied = await appliedOf(page);
  const from = server.mark();
  fs.appendFileSync(specFile, FAILING_TEST);
  await server.waitForLine(/^quality: tests 1 spec \(delta\)/, from);
  await page.waitForFunction(() => /1 failed/.test(document.querySelector('.quality-line')?.textContent || ''), null, { timeout: 60000 });
  const isMarked = await menuMarkCount(page, entry);
  report.check('a failed test updates the line and the header menu in place', isMarked === 1 && await page.evaluate(() => window.neoNoReload === true), await lineText(page));
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, 'quality-line.png'), clip: { x: 40, y: 60, width: 1360, height: 220 } });
  await page.click('.quality-line');
  await page.waitForSelector('.quality-details .q-row.is-error', { timeout: 10000 });
  const failure = await page.locator('.quality-details .q-row.is-error').first().innerText();
  report.check('the details list the failed test with file:line', /accordion-divider\.component\.spec\.ts:\d+/.test(failure) && /fails on purpose/.test(failure), failure.replace(/\s+/g, ' '));
  await page.screenshot({ path: path.join(SHOTS, 'quality-details.png'), clip: { x: 40, y: 60, width: 1360, height: 620 } });
  fs.writeFileSync(specFile, original);
  await page.waitForFunction(() => !/failed/.test(document.querySelector('.quality-line')?.textContent || ''), null, { timeout: 60000 });
  report.check('the fixed spec clears the line and the marker', (await menuMarkCount(page, entry)) === 0);
  return delta;
}

/** Waits until the dev server wrote library.json without quality (the restart after the config change). */
async function waitForNoQuality(dataFile, timeout = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (!fs.readFileSync(dataFile, 'utf8').includes('"quality"')) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('library.json still has quality after the config change');
}

async function checkQualityOff(page, { report, port, entry, scratch }) {
  scratch.writeConfig(undefined);
  await waitForNoQuality(path.join(scratch.siteRoot, 'data/library.json'));
  await page.goto(`http://localhost:${port}/#/${entry}/overview`);
  await page.reload(); // The same address only changes the hash: load the page again for the new data.
  await page.waitForSelector('.page-head', { timeout: 30000 });
  await page.waitForTimeout(500);
  const state = await page.evaluate(() => ({ line: !!document.querySelector('.quality'), marks: document.querySelectorAll('.t-mark').length, hasQuality: !!window.NEO_LIBRARY.quality }));
  const dataDir = path.join(scratch.siteRoot, 'data');
  const hasField = fs.readFileSync(path.join(dataDir, 'library.json'), 'utf8').includes('"quality"');
  report.check('quality off shows nothing', !state.line && !state.marks && !state.hasQuality && !hasField && !fs.existsSync(path.join(dataDir, 'quality')), JSON.stringify(state));
}

module.exports = { checkPageUpdates, checkQualityOff };
