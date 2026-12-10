#!/usr/bin/env node
/**
 * Checks that the stage shows the REAL acme-text-input and that the shell drives it:
 * notes change the component, arrows aim at real parts, typing logs real outputs, content projects.
 * Saves shots/real-text-input.png and shots/real-playground.png.
 * Usage: node prototype/tools/checks/live-checks/pages/check-text-input.cjs
 */
const path = require('path');
const { chromium, BASE, SHOTS, waitForLive, liveFrame, makeReport } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();

async function checkNotes(page) {
  const frame = liveFrame(page);
  await page.fill('.note input[data-input="label"]', 'Email address');
  await page.waitForTimeout(300);
  report.check('label note changes the real mat-label', (await frame.locator('mat-label').innerText()).includes('Email address'));
  const marker = frame.locator('.mat-mdc-form-field-required-marker');
  const before = await marker.count();
  await page.click('.note .switch[data-input="required"]');
  await page.waitForTimeout(300);
  const after = await marker.count();
  report.check('required switch adds or removes the real required marker', Math.abs(before - after) === 1, `before ${before}, after ${after}`);
  await page.click('.note .switch[data-input="required"]');
  await page.fill('.note input[data-input="startIcon"]', 'home');
  await page.waitForTimeout(300);
  report.check('startIcon note changes the real prefix icon', (await frame.locator('.input-text__prefix').innerText()).trim() === 'home');
  await page.fill('.note input[data-input="startIcon"]', '');
  await page.waitForTimeout(300);
  report.check('an empty startIcon removes the prefix icon', (await frame.locator('.input-text__prefix').count()) === 0);
  await page.fill('.note input[data-input="startIcon"]', 'person');
  await page.fill('.note input[data-input="label"]', 'Full name');
}

async function checkArrows(page) {
  await page.waitForTimeout(400);
  const targets = await page.$$eval('.note', (notes) => notes.map((note) => note.dataset.target));
  const expected = 'label,input,help,field,input,icons-start';
  report.check(`notes aim at real parts (${expected})`, targets.join() === expected, targets.join());
  report.check('one wire per note', (await page.locator('.wire').count()) === targets.length);
  await liveFrame(page).locator('mat-label').hover();
  await page.waitForTimeout(300);
  const active = await page.$$eval('.note.is-active', (notes) => notes.map((note) => note.dataset.target));
  report.check('hover on the real label turns its note and wire blue', active.join() === 'label', active.join());
}

/** No wire runs across the component: every point but the last few px stays out of its box. */
async function checkWireRoutes(page) {
  const crossing = await page.evaluate(() => {
    const stage = document.querySelector('.stage');
    const origin = stage.getBoundingClientRect();
    const box = window.neoDocsDev.componentBox(stage);
    const inner = { left: box.left - origin.left + 2, top: box.top - origin.top + 2, right: box.right - origin.left - 2, bottom: box.bottom - origin.top - 2 };
    return [...stage.querySelectorAll('.wire .line')].filter((line) => {
      const length = line.getTotalLength();
      for (let at = 0; at < length - 14; at += 3) {
        const point = line.getPointAtLength(at);
        if (point.x > inner.left && point.x < inner.right && point.y > inner.top && point.y < inner.bottom) return true;
      }
      return false;
    }).length;
  });
  report.check('no wire runs across the component box', crossing === 0, `${crossing} crossing`);
}

/** The Box model switch: off by default, on draws backdrop and slots, the state survives a reload. */
async function checkBoxModel(page) {
  const count = (selector) => page.locator(selector).count();
  report.check('Box model is off by default: no backdrop, no slots', (await count('.bm.is-backdrop')) === 0 && (await count('.slot:not(.is-reserved)')) === 0);
  await page.click('[data-act="box-model"]');
  await page.waitForTimeout(300);
  const isOn = (await page.getAttribute('[data-act="box-model"]', 'aria-checked')) === 'true';
  report.check('Box model on draws the backdrop and the slots', isOn && (await count('.bm.is-backdrop')) === 1 && (await count('.slot')) > 0);
  await page.reload();
  await waitForLive(page);
  await page.waitForTimeout(600);
  report.check('Box model state survives a reload', (await count('.bm.is-backdrop')) === 1);
  await page.click('[data-act="box-model"]');
  await page.waitForTimeout(300);
  report.check('Box model off removes the backdrop and the slots again', (await count('.bm.is-backdrop')) === 0 && (await count('.slot-caption:not(.is-reserved)')) === 0);
}

/**
 * Sets mode READ_WRITE in the mode note, opens the editor, types `text` and leaves with Tab.
 * The library emits `valueAccepted` on blur only in READ_WRITE (WRITE_ONLY blur emits no commit),
 * so the check sets that mode itself and does not depend on the start sample.
 */
async function typeInReadWrite(page, text) {
  const frame = liveFrame(page);
  await page.click('.note .sel[data-input="mode"] .sel-btn');
  await page.click('.note .sel[data-input="mode"] li[data-value="READ_WRITE"]');
  await page.waitForTimeout(600);
  const input = frame.locator('input[matInput]');
  if (!(await input.count())) await frame.locator(`${PREFIX}-field-view`).click();
  await input.fill(text);
  await input.press('Tab');
  await page.waitForTimeout(300);
}

async function checkPlayground(page) {
  await page.goto(`${BASE}#/${PREFIX}-text-input/playground`);
  await waitForLive(page);
  const frame = liveFrame(page);
  await page.click('[data-side-tab="content"]');
  await page.fill('#edArea', `<${PREFIX}-error>Enter your full name</${PREFIX}-error>`);
  if ((await page.getAttribute('.note .switch[data-input="required"]', 'aria-checked')) !== 'true') await page.click('.note .switch[data-input="required"]');
  await page.waitForTimeout(600);
  const input = frame.locator('input[matInput]');
  await input.fill('');
  await input.press('Tab');
  await page.waitForTimeout(300);
  const error = await frame.locator('mat-error').innerText().catch(() => '');
  report.check(`Content tab projects <${PREFIX}-error> into the real mat-error`, error.includes('Enter your full name'), error.trim());
  await typeInReadWrite(page, 'Grace Hopper');
  await page.click('[data-side-tab="events"]');
  await page.waitForTimeout(300);
  const log = await page.locator('#evList').innerText();
  report.check('typing logs real outputs (valueAccepted, blur, form value)', ['valueAccepted', 'blur', 'form value'].every((name) => log.includes(name)));
  report.check('the stage is still the same live frame after a side tab switch', (await page.locator('[data-live-frame]').count()) === 1);
  if (!(await frame.locator('input[matInput]').count())) await frame.locator(`${PREFIX}-field-view`).click();
  await frame.locator('input[matInput]').focus();
  await page.locator('.notes.left .note').first().hover();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'real-playground.png') });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${BASE}#/${PREFIX}-text-input/overview`);
  await waitForLive(page);
  report.check('stage shows the live preview, not a mock', (await page.locator('[data-mock]').count()) === 0 && (await liveFrame(page).locator(`${PREFIX}-text-input mat-form-field`).count()) === 1);
  report.check('the preview reports status ok', (await page.getAttribute('.stage', 'data-live-status')) === 'ok');
  await checkNotes(page);
  await checkArrows(page);
  await checkWireRoutes(page);
  await checkBoxModel(page);
  await page.locator('.notes.right .note').first().hover();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, 'real-text-input.png') });
  await checkPlayground(page);
  report.check('no page errors in the shell', !errors.length, errors.join(' | '));
  await browser.close();
  report.done();
})();
