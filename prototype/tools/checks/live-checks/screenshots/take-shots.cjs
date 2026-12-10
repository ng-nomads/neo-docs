#!/usr/bin/env node
/**
 * Throwaway screenshot runner. Drives the prototype with headless Playwright and saves .cache/shots/*.png:
 * every view at 1440 x 900, plus overview and playground at 1280, 1920 and 390 (phone) wide.
 * Usage: node prototype/tools/checks/live-checks/screenshots/take-shots.cjs [name ...]   (no names = all)
 * It does not start a server: serve prototype/ on http://localhost:8888/ first (or set BASE).
 */
const path = require('path');
const { chromium, BASE, SHOTS: OUT } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');
const only = process.argv.slice(2);
const SIZES = { 1440: [1440, 900], 1280: [1280, 800], 1920: [1920, 1080], 390: [390, 844], '1280x720': [1280, 720] };

/** The stage input: inside the live preview iframe, or in the mock when the preview did not load. */
const inStage = async (page, mockSelector, liveSelector) => ((await page.locator('[data-mock]').count())
  ? page.locator(`[data-mock] ${mockSelector}`) : page.frameLocator('[data-live-frame]').locator(liveSelector));
const stageInput = (page) => inStage(page, 'input', 'input[matInput]');
const typeInStage = async (page, text) => {
  const input = await stageInput(page);
  await input.click();
  await input.fill(text);
};

const centreStage = (p) => p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));

/** The page area around `options.clip` (plus `options.pad` px), or the whole viewport. */
async function clipOf(page, options) {
  if (!options.clip) return undefined;
  const box = await page.locator(options.clip).first().boundingBox();
  const pad = options.pad || 0;
  return { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad / 2), width: box.width + 2 * pad, height: box.height + pad };
}

/** name -> [width, start hash, steps, options { scale, clip, pad }] */
const SHOTS = {
  'overview-hero': [1440, `#/${PREFIX}-text-input/overview`, async (p) => p.hover('.notes.left .note >> nth=1')],
  'button-hero': [1440, `#/${PREFIX}-button/overview`, async (p) => p.hover('.notes.right .note >> nth=0')],
  'placeholder-hero': [1440, `#/${PREFIX}-banner/overview`, async (p) => p.hover('.notes.right .note >> nth=0')],
  search: [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.keyboard.press('Meta+k'); await p.keyboard.type('butt'); await p.keyboard.press('ArrowDown');
  }],
  tree: [1440, `#/${PREFIX}-banner/overview`, async () => {}],
  code: [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.fill('.note input[data-input="label"]', 'Email');
    await p.click('[data-code-tab="ts"]');
    await p.evaluate(() => document.querySelector('#code-h').closest('.section').scrollIntoView({ block: 'start', behavior: 'instant' }));
  }],
  api: [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.evaluate(() => document.querySelector('#api').scrollIntoView({ block: 'start', behavior: 'instant' }));
  }],
  'overview-docs': [1440, `#/${PREFIX}-button/overview`, async (p) => {
    await p.evaluate(() => document.querySelector('#docs').scrollIntoView({ block: 'start', behavior: 'instant' }));
  }],
  playground: [1440, `#/${PREFIX}-text-input/playground`, async (p) => {
    await typeInStage(p, 'Grace Hopper');
    await p.locator('.note input[data-input="placeholder"]').click();
    await p.fill('#edArea', `<${PREFIX}-error>Enter your full name</${PREFIX}-error>\n<span ngProjectAs="[suffix]">kg</span>`);
    await p.hover('.notes.left .note >> nth=1');
  }],
  'playground-events': [1440, `#/${PREFIX}-text-input/playground`, async (p) => {
    await typeInStage(p, 'Grace Hopper');
    await (await inStage(p, '.end-ic', '.input-text__suffix')).click();
    await typeInStage(p, 'Ada');
    await p.locator('.note input[data-input="help"]').click();
    await p.click('[data-side-tab="events"]');
  }],
  'playground-inputs': [1440, `#/${PREFIX}-button/playground`, async (p) => { await p.click('[data-act="all-inputs"]'); }],
  'playground-placeholder': [1440, `#/${PREFIX}-banner/playground`, async (p) => { await p.click('[data-side-tab="events"]'); }],
  dark: [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.click('#themeOpen'); await p.click('[data-mode="dark"]'); await p.keyboard.press('Escape'); await p.hover('.notes.right .note >> nth=1');
  }],
  'dark-playground': [1440, `#/${PREFIX}-button/playground`, async (p) => {
    await p.click('#themeOpen'); await p.click('[data-mode="dark"]'); await p.keyboard.press('Escape'); await p.click('[data-side-tab="code"]'); await p.hover('.notes.left .note >> nth=0');
  }],
  ai: [1440, `#/${PREFIX}-text-input/overview`, async (p) => { await p.click('#aiOpen'); }],
  'cool-text-input': [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.click('.sample-picker [data-value="Required with icons"]');
    await p.waitForSelector('.stage[data-live-status]'); await p.waitForTimeout(1500);
    await p.fill('.note input[data-input="startIcon"]', '');
    await p.waitForTimeout(500);
    await p.hover('.notes.right .note >> nth=2');
    await p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
  }],
  'cool-playground': [1440, `#/${PREFIX}-text-input/playground`, async (p) => { await p.hover('.notes.left .note >> nth=0'); }],
  'cool-button': [1440, `#/${PREFIX}-button/overview`, async (p) => {
    await p.click('[data-act="box-model"]');
    await p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.frameLocator('[data-live-frame]').locator(`.${PREFIX}-button__label`).hover();
  }],
  'cool-card': [1440, `#/${PREFIX}-card/overview`, async (p) => {
    await p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.hover('.notes.right .note >> nth=0');
  }],
  'cool-empty': [1440, `#/${PREFIX}-filter-panel/overview`, async (p) => {
    await p.waitForTimeout(2500);
    await p.evaluate(() => document.querySelector('.stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
  }],
  'r3-text-input-off': [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.click('.sample-picker [data-value="Required with icons"]'); await p.waitForTimeout(1500);
    await p.fill('.note input[data-input="startIcon"]', ''); await centreStage(p);
  }],
  'r3-text-input-on': [1440, `#/${PREFIX}-text-input/overview`, async (p) => {
    await p.click('.sample-picker [data-value="Required with icons"]'); await p.waitForTimeout(1500);
    await p.fill('.note input[data-input="startIcon"]', ''); await p.click('[data-act="box-model"]'); await centreStage(p);
    await p.frameLocator('[data-live-frame]').locator('input[matInput]').hover();
  }],
  'r3-button-off': [1440, `#/${PREFIX}-button/overview`, async (p) => { await centreStage(p); await p.hover('.notes.left .note >> nth=0'); }],
  'r3-button-on': [1440, `#/${PREFIX}-button/overview`, async (p) => {
    await p.click('[data-act="box-model"]'); await centreStage(p);
    await p.frameLocator('[data-live-frame]').locator(`.${PREFIX}-button__label`).hover();
  }],
  'r3-button-zoom': [1440, `#/${PREFIX}-button/overview`, async (p) => {
    await p.click('[data-act="box-model"]'); await centreStage(p);
    await p.frameLocator('[data-live-frame]').locator(`.${PREFIX}-button__label`).hover();
  }, { scale: 2, clip: '.center[data-live]', pad: 120 }],
  'r3-playground': [1440, `#/${PREFIX}-text-input/playground`, async (p) => {
    await p.click('[data-side-tab="inputs"]'); await p.hover('.notes.left .note >> nth=0');
  }],
  'r3-card': [1440, `#/${PREFIX}-card/overview`, async (p) => { await centreStage(p); await p.hover('.notes.right .note >> nth=0'); }],
  'r3-present': [1440, `#/${PREFIX}-text-input/present`, async (p) => { await p.waitForTimeout(800); await p.mouse.move(200, 860); }],
  'r3-present-step': [1440, `#/${PREFIX}-text-input/present`, async (p) => {
    await p.waitForTimeout(800); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.mouse.move(700, 880);
  }],
  'r3-present-box': [1440, `#/${PREFIX}-button/present`, async (p) => { await p.waitForTimeout(800); await p.keyboard.press('b'); await p.mouse.move(700, 880); }],
  'r3-present-1920': [1920, `#/${PREFIX}-text-input/present`, async (p) => { await p.waitForTimeout(800); await p.keyboard.press('ArrowRight'); await p.mouse.move(900, 1060); }],
  'r3-present-1280': ['1280x720', `#/${PREFIX}-button/present`, async (p) => { await p.waitForTimeout(800); await p.keyboard.press('?'); await p.mouse.move(640, 700); }],
  'r3-present-search': [1440, `#/${PREFIX}-button/overview`, async (p) => { await p.keyboard.press('Meta+k'); await p.keyboard.type('present'); }],
  'w1280-overview': [1280, `#/${PREFIX}-text-input/overview`, async () => {}],
  'w1280-playground': [1280, `#/${PREFIX}-text-input/playground`, async () => {}],
  'w1920-overview': [1920, `#/${PREFIX}-text-input/overview`, async () => {}],
  'w1920-playground': [1920, `#/${PREFIX}-text-input/playground`, async () => {}],
  'w390-overview': [390, `#/${PREFIX}-text-input/overview`, async () => {}],
  'w390-playground': [390, `#/${PREFIX}-text-input/playground`, async () => {}],
  'w390-menu': [390, `#/${PREFIX}-text-input/overview`, async (p) => { await p.click('#navOpen'); }],
};

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [name, [w, hash, steps, options = {}]] of Object.entries(SHOTS)) {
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
