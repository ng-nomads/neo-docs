/**
 * Helpers of the layout editor check: the layout file (keep, write, put back), the dev update
 * mark, and readers for note rects, wire ends and control values on the open page.
 */
const fs = require('fs');
const path = require('path');

const { readConfig } = require('../../../../../preview/tools/read-config.cjs');
const { PREFIX } = require('../library-names.cjs');
const LAYOUT_FILE = readConfig().layout;

/** The file as it was before the check: its text, or null when there was no file. */
const keepLayoutFile = () => (fs.existsSync(LAYOUT_FILE) ? fs.readFileSync(LAYOUT_FILE, 'utf8') : null);

function putBackLayoutFile(text) {
  if (text === null) fs.rmSync(LAYOUT_FILE, { force: true });
  else if (!fs.existsSync(LAYOUT_FILE) || fs.readFileSync(LAYOUT_FILE, 'utf8') !== text) fs.writeFileSync(LAYOUT_FILE, text);
}

const readLayoutText = () => (fs.existsSync(LAYOUT_FILE) ? fs.readFileSync(LAYOUT_FILE, 'utf8') : '');

/** `<html data-neo-dev="ready 3">`: the number of dev updates the page applied. */
async function updateCount(page) {
  await page.waitForFunction(() => /^ready /.test(document.documentElement.dataset.neoDev || ''), null, { timeout: 30000 });
  return Number((await page.evaluate(() => document.documentElement.dataset.neoDev)).split(' ')[1]);
}

/** Waits until the page applied one more dev update than `count`. */
async function waitForUpdate(page, count) {
  await page.waitForFunction((before) => {
    const [state, applied] = (document.documentElement.dataset.neoDev || '').split(' ');
    return state === 'ready' && Number(applied) > before;
  }, count, { timeout: 30000 });
}

/** { <note key>: { x, y } } page positions of the notes of the stage. */
const noteSpots = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.stage .note')].map((note) => {
  const rect = note.getBoundingClientRect();
  return [note.dataset.noteKey, { x: Math.round(rect.x * 10) / 10, y: Math.round(rect.y * 10) / 10 }];
})));

/** { <note key>: { target, tip } }: the part each wire points at and where its head is. */
const wireEnds = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.stage .note')].map((note, index) => {
  const head = document.querySelector(`.stage [data-wire="${index}"] .head`);
  const match = head && head.getAttribute('transform').match(/translate\(([-\d.]+) ([-\d.]+)\)/);
  return [note.dataset.noteKey, { target: note.dataset.target, tip: match ? { x: Number(match[1]), y: Number(match[2]) } : null }];
})));

/** The values the note controls show, as one comparable text. */
const controlValues = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.stage .note [data-input]')].map((control) => [
  control.dataset.input, control.getAttribute('aria-checked'), control.value ?? null, control.querySelector?.('.sel-btn span')?.textContent ?? null,
])));

/** Drags a note by (moveX, moveY) page px, holding it at `grip` (default: its title). */
async function dragNote(page, key, moveX, moveY, grip = '.note-title span') {
  const dragHandle = page.locator(`.stage .note[data-note-key="${key}"] ${grip}`).first();
  const box = await dragHandle.boundingBox();
  const x = box.x + Math.min(box.width / 2, 24), y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + moveX / 2, y + moveY / 2, { steps: 5 });
  await page.mouse.move(x + moveX, y + moveY, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(120);
}

const isNear = (a, b, slack = 1) => !!a && !!b && Math.abs(a.x - b.x) <= slack && Math.abs(a.y - b.y) <= slack;
const moveOf = (from, to) => ({ dx: Math.round(to.x - from.x), dy: Math.round(to.y - from.y) });
const isEditing = (page) => page.evaluate(() => document.querySelector('.stage').classList.contains('is-editing'));
const draftOffsets = (page) => page.evaluate(() => { const { LAYOUT_EDIT } = window.neoDocsDev; return JSON.stringify(LAYOUT_EDIT.draft ? LAYOUT_EDIT.draft.offsets : null); });

async function openStage(page, view = 'overview') {
  await page.goto(`${process.env.BASE || 'http://localhost:8888/'}#/${PREFIX}-button/${view}`);
  await page.waitForSelector('.stage[data-live-status="ok"]', { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
}

module.exports = {
  LAYOUT_FILE, keepLayoutFile, putBackLayoutFile, readLayoutText, updateCount, waitForUpdate,
  noteSpots, wireEnds, controlValues, dragNote, isNear, moveOf, isEditing, draftOffsets, openStage,
};
