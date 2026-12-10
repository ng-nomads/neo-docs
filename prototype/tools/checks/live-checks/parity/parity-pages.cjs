/**
 * The two pages of a parity case and the steps that drive them.
 * Opens the library Storybook story (read only) and the neo-docs component page with the same
 * args, sent through the shell (values, then syncLive), so the component sits in the real stage
 * with notes, wires and layers around it.
 * The steps are the same in both. `context` is the frame that holds the component (the Storybook
 * page, or the neo-docs preview iframe). The pointer is real (mouse events go through the shell
 * page), so an overlay that catches the pointer shows up as a difference. Each step waits until
 * transitions and ripples are done.
 */
const { BASE, waitForLive } = require('../live-browser.cjs');

const STORYBOOK = process.env.STORYBOOK || 'http://localhost:6006/';
const HIDE_OVERLAYS = '.stage .wires, .stage .anatomy-layer { visibility: hidden !important; }';

/** URL args for Storybook: only simple values (`key:value;key:value`). */
const urlArgs = (args) => Object.entries(args || {}).map(([key, value]) => `${key}:${value}`).join(';');

async function openStorybook(browser, testCase) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 600 }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message.split('\n')[0]));
  const query = testCase.args ? `&args=${urlArgs(testCase.args)}` : '';
  await page.goto(`${STORYBOOK}iframe.html?id=${testCase.story}&viewMode=story${query}`, { waitUntil: 'load', timeout: 90000 });
  const host = page.locator(testCase.entry).first();
  await host.waitFor({ timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const args = await page.evaluate(() => {
    const story = window.__STORYBOOK_PREVIEW__?.currentRender?.story;
    return JSON.parse(JSON.stringify(story?.initialArgs ?? {}));
  });
  return { page, context: page.mainFrame(), host, args: { ...args, ...testCase.args }, errors };
}

/** Storybook wraps form fields in a 85% box. Give the wrapper the width the neo-docs frame gives. */
async function matchWidth(storybook, width) {
  const box = await storybook.host.boundingBox();
  if (Math.abs(box.width - width) < 1) return;
  await storybook.host.evaluate((element, px) => { element.parentElement.style.width = `${px}px`; }, width);
  await storybook.page.waitForTimeout(400);
}

async function openNeoDocs(browser, testCase, args) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message.split('\n')[0]));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text().split('\n')[0]));
  await page.goto(`${BASE}#/${testCase.entry}/overview`);
  await waitForLive(page);
  await page.evaluate(({ id, values, formValue }) => {
    // The dev client's hook (js/dev-client/dev-client.js): the shell modules keep their names private.
    const { BY_ID, valuesOf, liveSessionOf, syncLive } = window.neoDocsDev;
    const entry = BY_ID.get(id);
    for (const input of entry.inputs) if (Object.hasOwn(values, input.name)) valuesOf(entry)[input.name] = values[input.name];
    const session = liveSessionOf(document.querySelector('.stage'));
    if (formValue !== undefined) session.formValue = formValue;
    syncLive(session);
  }, { id: testCase.entry, values: args, formValue: testCase.formValue });
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: HIDE_OVERLAYS }).then((tag) => tag.evaluate((style) => { style.id = 'parity-hide'; style.disabled = true; }));
  const context = page.frames().find((frame) => frame.url().includes('preview/index.html'));
  const host = context.locator(testCase.entry).first();
  await host.waitFor();
  return { page, context, host, errors };
}

/** Shows or hides the shell overlays (wires, layers) for a screenshot of the component alone. */
async function setOverlays(neoDocs, isShown) {
  await neoDocs.page.evaluate((shown) => { document.getElementById('parity-hide').disabled = shown; }, isShown);
}

/** How many times the preview created the component (preview-session.ts counts on <body>). */
async function renderCount(neoDocs) {
  return neoDocs.context.evaluate(() => Number(document.body.dataset.renders || 0));
}

const SETTLE_MS = 600;
const TYPED_TEXT = ' Grace';

/** The first visible match of the selector in the component. */
const partOf = (context, host, selector) => context.locator(`${host} ${selector}`).first();

/** A point outside the component, in the page: the pointer leaves the component. */
async function moveAway(page) {
  await page.mouse.move(2, 2);
}

const ACTIONS = {
  async rest(page) { await moveAway(page); },
  async hover(page, part) { await part.hover(); },
  async focus(page, part) { await moveAway(page); await part.focus(); },
  async press(page, part) {
    const box = await part.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  },
  async release(page) { await page.mouse.up(); },
  async click(page, part) { await part.click(); },
  async type(page) { await page.keyboard.type(TYPED_TEXT, { delay: 30 }); },
  async blur(page, part, context) {
    await moveAway(page);
    await context.evaluate(() => document.activeElement?.blur?.());
  },
};

/** Runs one step: [name, action, selector]. */
async function runStep(page, context, host, step) {
  const [, action, selector] = step;
  const part = selector ? partOf(context, host, selector) : null;
  await ACTIONS[action](page, part, context);
  await page.waitForTimeout(SETTLE_MS);
}

module.exports = { openStorybook, openNeoDocs, matchWidth, setOverlays, renderCount, runStep };
