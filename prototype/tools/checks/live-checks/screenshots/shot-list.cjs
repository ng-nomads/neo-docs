/**
 * The list of screenshots for take-shots.cjs: name -> [width, start hash, steps, options].
 */
const { PREFIX } = require('../library-names.cjs');
const { inStage, typeInStage, centreStage } = require('./shot-helpers.cjs');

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

module.exports = { SHOTS };
