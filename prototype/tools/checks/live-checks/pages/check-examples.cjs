#!/usr/bin/env node
/**
 * Checks the examples in the real site: every example renders live from its generated component,
 * the variant grid renders all cells in one iframe, the code viewer shows the full file (no mocks),
 * HTTP examples get their mock (loading, data, error), and the tree and "Used in examples" link them.
 * Saves shots/ex-*.png. Needs the prototype on BASE (http://localhost:8888/).
 * Usage: node prototype/tools/checks/live-checks/pages/check-examples.cjs
 */
const path = require('path');
const { chromium, BASE, SHOTS, makeReport } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const WIDTH = 1440;

/** Opens a page tall enough that the main column does not scroll, so element shots are whole. */
async function openPage(browser, hash, errors) {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 1000 } });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${BASE}${hash}`);
  await page.waitForSelector('#page h1');
  return page;
}

/** Waits until every example and grid frame on the page reported `rendered`, then lets it size. */
async function waitForFrames(page, timeout = 15000) {
  await page.waitForFunction(() => [...document.querySelectorAll('[data-ex-frame]')].every((frame) => frame.dataset.status), null, { timeout });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

async function growToContent(page) {
  const height = await page.evaluate(() => document.querySelector('#page').scrollHeight + 120);
  await page.setViewportSize({ width: WIDTH, height: Math.min(height, 12000) });
  await page.waitForTimeout(400);
}

const shot = (locator, name) => locator.screenshot({ path: path.join(SHOTS, name) });
/** The variant grid frame of an entry, found by its src, so the display name does not matter. */
const variantsFrame = (page, id) => page.frameLocator(`iframe[src*="variants=${id}"]`);
const frameOf = (page, title) => page.frameLocator(`iframe[title="${title}"]`);

async function checkComponentPage(browser) {
  const errors = [];
  const page = await openPage(browser, `#/${PREFIX}-text-input/overview`, errors);
  await waitForFrames(page);
  await growToContent(page);
  const statuses = await page.$$eval('#examples [data-ex-frame]', (frames) => frames.map((frame) => frame.dataset.status));
  report.check('text input: 3 examples render live', statuses.length === 3 && statuses.every((status) => status === 'ok'), statuses.join());
  const error = frameOf(page, 'Live example: Required with an error');
  report.check(`example 1 renders the real ${PREFIX}-text-input with its label`, (await error.locator('mat-label').innerText()).includes('Email'));
  const cells = await variantsFrame(page, `${PREFIX}-text-input`).locator('.neo-cell').count();
  report.check('variant grid: 10 cells in one iframe', cells === 10 && (await page.locator('#variants iframe').count()) === 1, `${cells} cells`);
  const caption = await variantsFrame(page, `${PREFIX}-text-input`).locator('.neo-cell-caption').first().innerText();
  report.check('variant grid: cell caption names the values', caption === 'appearance=fill · mode=READ_ONLY', caption);
  const code = await page.locator('[data-ex-code="text-input-required-with-an-error"] pre').innerText();
  report.check('code viewer: full file with imports and selector', /import \{ FormControl, ReactiveFormsModule, Validators \} from '@angular\/forms';/.test(code) && code.includes("selector: 'neo-ex-text-input-required-with-an-error'"));
  await shot(page.locator('#variants'), 'ex-variants-grid.png');
  await shot(page.locator('#examples'), 'ex-text-input-examples.png');
  await shot(page.locator('#ex-text-input-read-write-field'), 'ex-code-viewer.png');
  await page.click('[data-ex-tab="template"][data-example="text-input-required-with-an-error"]');
  const template = await page.locator('[data-ex-code="text-input-required-with-an-error"] pre').innerText();
  report.check('Template tab shows only the template', template.trim().startsWith(`<${PREFIX}-text-input`) && !template.includes('import'));
  report.check('Used in examples lists the profile form', (await page.locator('#used-in a').allInnerTexts()).some((text) => text.includes('Edit a profile')));
  await page.click('#navOpen');
  await page.click('.nav-tab[data-group="/examples"]');
  const patternLinks = await page.locator('.nav-items .nav-link[data-pattern]').count();
  report.check('header menu has an Examples group with the pattern pages', (await page.locator('.nav-tab[data-group="/examples"]').innerText()).includes('Examples') && patternLinks > 0, `${patternLinks} pages`);
  await page.keyboard.press('Escape');
  report.check('text input page: no console errors', !errors.length, errors.slice(0, 2).join(' | '));
  await page.close();
}

async function checkPatternPages(browser) {
  const errors = [];
  const page = await openPage(browser, '#/examples/profile-form', errors);
  await waitForFrames(page);
  await growToContent(page);
  const form = frameOf(page, 'Live example: Edit a profile');
  report.check('profile form renders text input, select and button', (await form.locator(`${PREFIX}-text-input`).count()) === 1 && (await form.locator(`${PREFIX}-select-input`).count()) === 1 && (await form.locator(`${PREFIX}-button`).count()) === 1);
  report.check('pattern page links the components it uses', (await page.locator('.ex-chip').count()) === 4);
  await shot(page.locator('#page'), 'ex-pattern-profile-form.png');
  await page.goto(`${BASE}#/examples/team-list`);
  const loading = frameOf(page, 'Live example: Load the team');
  await loading.locator('text=Loading the team').waitFor({ timeout: 5000 });
  await growToContent(page);
  await shot(page.locator('#ex-team-list-load-the-team'), 'ex-team-list-loading.png');
  report.check('HTTP example shows its loading state first (mock delay)', true);
  await loading.locator(`${PREFIX}-list`).waitFor({ timeout: 5000 });
  const rows = await loading.locator('strong').allInnerTexts();
  report.check('HTTP example lists the mocked rows through the TemplateRef', rows.join() === 'Ada Lovelace,Grace Hopper,Katherine Johnson', rows.join());
  const failing = frameOf(page, 'Live example: Server error');
  await failing.locator('[role="alert"]').waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  await shot(page.locator('#ex-team-list-server-error'), 'ex-team-list-error.png');
  report.check('status=500 mock shows the error state', (await failing.locator('[role="alert"]').innerText()).includes('could not be loaded'));
  const code = await page.locator('[data-ex-code="team-list-load-the-team"] pre').innerText();
  report.check('code viewer has no mock plumbing', !/mock|Mock|EXAMPLE_MOCKS/.test(code) && code.includes("httpResource<ListItemNewData[]>(() => '/api/team')"));
  report.check('Mock data section shows GET /api/team', (await page.locator('#ex-team-list-load-the-team .ex-mock-req').innerText()).includes('/api/team'));
  report.check('pattern pages: no console errors', !errors.length, errors.slice(0, 2).join(' | '));
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await checkComponentPage(browser);
    await checkPatternPages(browser);
  } catch (error) {
    report.check('examples run finished', false, error.message.split('\n')[0]);
  } finally {
    await browser.close();
    report.done();
  }
})();
