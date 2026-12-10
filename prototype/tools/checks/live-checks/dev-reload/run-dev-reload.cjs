#!/usr/bin/env node
/**
 * Dev reload check. Needs `neo-docs dev` on BASE. Adds a temporary examples file next to the
 * acme-button examples (zz-dev-check.examples.md), waits until the open page says "Updated", and
 * checks that the page changed IN PLACE: no page reload, same route and scroll, the note value
 * kept in the shell and in the live component, and the new example rendered live. Then it removes
 * the file and checks that the example goes away again. The file is always removed at the end.
 * Usage: node prototype/tools/checks/live-checks/dev-reload/run-dev-reload.cjs
 */
const fs = require('fs');
const path = require('path');
const { chromium, BASE, LIBRARY, makeReport } = require('../live-browser.cjs');
const { ROOT } = require('../../../../../preview/tools/read-config.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const OWNER = LIBRARY.examples.find((example) => example.owner.entryId === `${PREFIX}-button`);
/** Example paths in library.json are relative to the neo-docs folder (the extractor's working folder). */
const TEMP_FILE = path.join(path.resolve(ROOT, path.dirname(OWNER.file)), 'zz-dev-check.examples.md');
const EXAMPLE_TITLE = 'Live example: Dev check example';
const SCROLL = 200;
const TEMP_TEXT = `# Dev check

## Dev check example

Written by the dev reload check (prototype/tools/checks/live-checks/dev-reload). The check removes it.

\`\`\`html example
<${PREFIX}-button variant="text" name="Dev check" />
\`\`\`
`;

/** `<html data-neo-dev="ready 3">` of the dev client: server state and updates applied. */
const devMark = (page) => page.evaluate(() => document.documentElement.dataset.neoDev || '');

/** Writes or removes the file, then waits until the page applied one more update and the server is ready. */
async function changeAndWait(page, change) {
  await page.waitForFunction(() => /^ready /.test(document.documentElement.dataset.neoDev || ''), null, { timeout: 30000 });
  const updates = Number((await devMark(page)).split(' ')[1]);
  const started = Date.now();
  change();
  await page.waitForFunction((count) => {
    const [state, applied] = (document.documentElement.dataset.neoDev || '').split(' ');
    return state === 'ready' && Number(applied) > count;
  }, updates, { timeout: 30000 });
  return Date.now() - started;
}

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}#/${PREFIX}-button/overview`);
  await page.waitForSelector('.stage[data-live-status="ok"]', { timeout: 20000 });
  report.check('the dev server added the dev client to the page', await page.evaluate(() => typeof window.neoDocsDev?.applyDevUpdate === 'function'));
  await page.fill('.note input[data-input="name"]', 'Kept value');
  await page.waitForTimeout(400);
  await page.evaluate((top) => { window.neoNoReload = true; document.querySelector('#main').scrollTop = top; }, SCROLL);
  return page;
}

async function checkAdded(page, ms) {
  report.check('a new examples file updates the open page', true, `${ms} ms from file write to "Updated"`);
  const state = await page.evaluate(() => ({ isSamePage: window.neoNoReload === true, hash: location.hash, top: document.querySelector('#main').scrollTop }));
  report.check('no page reload, same route', state.isSamePage && state.hash === `#/${PREFIX}-button/overview`, state.hash);
  report.check('same scroll position', Math.abs(state.top - SCROLL) <= 2, `${state.top}`);
  const frame = page.frameLocator('[data-live-frame]');
  await page.waitForSelector('[data-live-frame]:not([data-waiting])', { timeout: 10000 });
  await page.waitForTimeout(400);
  const label = await frame.locator(`${PREFIX}-button`).first().innerText();
  report.check('the note value stays in the live component', label.includes('Kept value'), JSON.stringify(label));
  const example = page.frameLocator(`iframe[title="${EXAMPLE_TITLE}"]`);
  const text = await example.locator(`${PREFIX}-button`).innerText({ timeout: 15000 }).catch(() => '');
  report.check('the new example renders live', text.includes('Dev check'), JSON.stringify(text));
}

(async () => {
  fs.rmSync(TEMP_FILE, { force: true });
  const browser = await chromium.launch();
  try {
    const page = await openPage(browser);
    await checkAdded(page, await changeAndWait(page, () => fs.writeFileSync(TEMP_FILE, TEMP_TEXT)));
    const ms = await changeAndWait(page, () => fs.rmSync(TEMP_FILE));
    report.check('removing the file removes the example in place', (await page.locator(`iframe[title="${EXAMPLE_TITLE}"]`).count()) === 0, `${ms} ms`);
    report.check('the dev server reports no error', (await devMark(page)).startsWith('ready'));
  } catch (error) {
    report.check('dev reload', false, error.message.split('\n')[0]);
  } finally {
    fs.rmSync(TEMP_FILE, { force: true });
    await browser.close();
  }
  report.done();
})();
