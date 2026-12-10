#!/usr/bin/env node
/**
 * Checks presentation mode: the ways in (button, P key, search command, deep link), the steps,
 * the B key, Shift+Arrow to the next component, the key help and Esc to leave.
 * Usage: node prototype/tools/checks/live-checks/pages/check-present.cjs
 */
const { chromium, BASE, waitForLive, makeReport } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const hashView = (page) => page.evaluate(() => location.hash);

async function checkWaysIn(page) {
  await page.goto(`${BASE}#/${PREFIX}-button/overview`);
  await waitForLive(page);
  await page.click('[data-act="present"]');
  await page.waitForTimeout(800);
  report.check('the Present button opens presentation mode', (await hashView(page)) === `#/${PREFIX}-button/present` && (await page.locator('#present .stage').count()) === 1);
  report.check('presentation mode hides the shell', await page.evaluate(() => getComputedStyle(document.querySelector('.shell')).visibility === 'hidden'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  report.check('Esc goes back to the overview', (await hashView(page)) === `#/${PREFIX}-button/overview` && (await page.locator('#present').count()) === 0);
  await page.keyboard.press('p');
  await page.waitForTimeout(500);
  report.check('the P key opens presentation mode', (await hashView(page)) === `#/${PREFIX}-button/present`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Meta+k');
  await page.keyboard.type('present');
  const first = await page.locator('#searchList [role=option]').first().innerText();
  report.check('search "present" offers "Present Button"', first.includes('Present Button'), first.replace(/\s+/g, ' '));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  report.check('the search command opens presentation mode', (await hashView(page)) === `#/${PREFIX}-button/present`);
}

async function checkSteps(page) {
  await page.goto(`${BASE}#/${PREFIX}-text-input/present`);
  await waitForLive(page);
  await page.mouse.move(5, 5);
  const notes = await page.locator('#present .note').count();
  report.check('step 1 shows all notes at rest', (await page.innerText('#presentStep')).startsWith(`1 / ${notes + 1}`) && (await page.locator('#present .note.is-active').count()) === 0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  const active = await page.$$eval('#present .note.is-active', (list) => list.map((note) => note.getAttribute('aria-label')));
  report.check('→ and Space move to step 3: one note active', active.length === 1 && (await page.innerText('#presentStep')).startsWith('3 /'), active.join());
  await page.mouse.move(700, 450);
  await page.mouse.move(5, 5);
  report.check('the step note stays active after the pointer moves', (await page.locator('#present .note.is-active.is-step').count()) === 1);
  await page.keyboard.press('ArrowLeft');
  report.check('← moves back', (await page.innerText('#presentStep')).startsWith('2 /'));
  await page.keyboard.press('b');
  await page.waitForTimeout(400);
  report.check('B turns the Box model on', (await page.locator('#present .bm.is-backdrop').count()) === 1);
  await page.keyboard.press('b');
  await page.waitForTimeout(300);
  report.check('B again turns it off', (await page.locator('#present .bm.is-backdrop').count()) === 0);
  await page.keyboard.press('?');
  report.check('? shows the key help', await page.isVisible('#presentHelp'));
  await page.keyboard.press('Escape');
  report.check('Esc closes the key help first', !(await page.isVisible('#presentHelp')) && (await page.locator('#present').count()) === 1);
  await page.keyboard.press('Shift+ArrowRight');
  await page.waitForTimeout(500);
  const next = await hashView(page);
  report.check('Shift+→ presents the next component', /\/present$/.test(next) && !next.includes(`${PREFIX}-text-input`), next);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await checkWaysIn(page);
  await checkSteps(page);
  report.check('no page errors', !errors.length, errors.join(' | '));
  await browser.close();
  report.done();
})();
