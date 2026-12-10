#!/usr/bin/env node
/**
 * Layout editor check. Needs `neo-docs dev` on BASE (http://localhost:8888/).
 * On `#/acme-button/overview` at 1400 x 900: edit mode (E), drag with live wires, controls not
 * changed by a drag, Undo, keys, Reset note, Cancel, Save (file content), reload (same place,
 * same wire end), the playground and the presentation show the saved place, Re-measure, Reset all,
 * the arrow handles (layout-wires.cjs: tip, bend, keys, Undo, Reset arrow, Cancel, Save, reload,
 * views, build), and the save endpoint refuses foreign or wrong requests.
 * The layout file is kept at the start and always put back at the end.
 * Usage: node prototype/tools/checks/live-checks/layout-edit/run-layout-edit.cjs
 */
const { chromium, BASE, makeReport } = require('../live-browser.cjs');
const { formatLayout } = require('../../../../../preview/tools/generate/layout-file.cjs');
const probe = require('./layout-probe.cjs');
const { checkSavedViews, checkEndpoint } = require('./layout-views.cjs');
const { checkWires } = require('./layout-wires.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const ID = `${PREFIX}-button`;
const SHOTS = process.env.LAYOUT_SHOTS || '';

/** The layout file without this component, so the check starts from the automatic layout. */
async function startClean(page, kept) {
  const layout = kept ? JSON.parse(kept) : {};
  if (!(ID in layout)) return;
  delete layout[ID];
  const text = formatLayout(layout);
  const count = await probe.updateCount(page);
  require('fs').writeFileSync(probe.LAYOUT_FILE, text);
  await probe.waitForUpdate(page, count);
}

async function checkDragAndControls(page, auto) {
  await page.keyboard.press('e');
  report.check('E starts edit mode', await probe.isEditing(page));
  report.check('controls in the notes are inert in edit mode', await page.evaluate(() => [...document.querySelectorAll('.stage .note .ctl')].every((control) => control.inert)));
  const values = await probe.controlValues(page);
  const lineBefore = await page.getAttribute('.stage [data-wire="0"] .line', 'd');
  const title = await page.locator('.note[data-note-key="say-what-it-does"] .note-title span').boundingBox();
  await page.mouse.move(title.x + 20, title.y + 10);
  await page.mouse.down();
  await page.mouse.move(title.x + 60, title.y + 40, { steps: 6 });
  await page.waitForTimeout(80);
  const lineDuring = await page.getAttribute('.stage [data-wire="0"] .line', 'd');
  await page.mouse.move(title.x + 103, title.y + 71, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  report.check('the wire follows the note during the drag', lineDuring !== lineBefore);
  const moved = probe.moveOf(auto['say-what-it-does'], (await probe.noteSpots(page))['say-what-it-does']);
  report.check('a drag snaps to the 8 px grid', moved.dx % 8 === 0 && moved.dy % 8 === 0 && moved.dx > 0 && moved.dy > 0, JSON.stringify(moved));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/layout-edit-mode.png` });
  await probe.dragNote(page, 'show-a-count', -40, 24, '.switch');
  await probe.dragNote(page, 'say-what-it-does', 0, 0, 'input');
  await page.mouse.click(...(await centreOf(page, '.note[data-note-key="show-a-count"] .switch')));
  report.check('a drag or a click on a control does not change a value', (await probe.controlValues(page)) === values);
  return moved;
}

const centreOf = async (page, selector) => { const box = await page.locator(selector).boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };

async function checkUndoAndReset(page, auto) {
  const isMac = process.platform === 'darwin';
  const before = await probe.draftOffsets(page);
  await page.keyboard.press(isMac ? 'Meta+z' : 'Control+z');
  const spots = await probe.noteSpots(page);
  report.check('Undo (Cmd/Ctrl+Z) takes back the last drag only', probe.isNear(spots['show-a-count'], auto['show-a-count']) && !probe.isNear(spots['say-what-it-does'], auto['say-what-it-does']), before);
  await page.locator('.note[data-note-key="pick-a-style"]').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  const keyed = probe.moveOf(auto['pick-a-style'], (await probe.noteSpots(page))['pick-a-style']);
  report.check('arrow keys move the focused note by 8 px', keyed.dx === -16 && keyed.dy === 0, JSON.stringify(keyed));
  await page.click('[data-edit="reset-note"]');
  report.check('Reset note puts the focused note back', probe.isNear((await probe.noteSpots(page))['pick-a-style'], auto['pick-a-style']));
  await probe.dragNote(page, 'add-an-icon', 0, 48);
  await page.dblclick('.note[data-note-key="add-an-icon"] .note-title span');
  report.check('double-click puts a note back', probe.isNear((await probe.noteSpots(page))['add-an-icon'], auto['add-an-icon']));
}

async function checkCancel(page, auto) {
  const fileBefore = probe.readLayoutText();
  await page.click('[data-edit="cancel"]');
  const spots = await probe.noteSpots(page);
  const isAuto = Object.keys(auto).every((key) => probe.isNear(spots[key], auto[key]));
  report.check('Cancel leaves edit mode and puts every note back', !(await probe.isEditing(page)) && isAuto);
  report.check('Cancel does not write the layout file', probe.readLayoutText() === fileBefore);
}

/** Moves two notes and saves. Returns the saved spots and wire ends. */
async function checkSave(page, auto) {
  await page.click('[data-act="edit-layout"]');
  await probe.dragNote(page, 'say-what-it-does', 83, 61);
  await page.locator('.note[data-note-key="add-an-icon"]').focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press('ArrowDown');
  const offsets = JSON.parse(await probe.draftOffsets(page));
  const count = await probe.updateCount(page);
  await page.evaluate(() => { window.neoNoReload = true; });
  await page.click('[data-edit="save"]');
  await probe.waitForUpdate(page, count);
  report.check('the saved layout comes back in place (no page reload)', await page.evaluate(() => window.neoNoReload === true));
  const expected = formatLayout({ ...JSON.parse(probe.readLayoutText() || '{}'), [ID]: offsets });
  const text = probe.readLayoutText();
  report.check('Save leaves edit mode', !(await probe.isEditing(page)));
  report.check('the layout file has the two offsets, sorted, one line per note', text === expected && new RegExp(`"${PREFIX}-button": \\{\\n {4}"add-an-icon": \\{ "dx": 0, "dy": 24 \\},\\n {4}"say-what-it-does": \\{ "dx": \\d+, "dy": \\d+ \\}\\n {2}\\}`).test(text), JSON.stringify(offsets));
  report.check('notes that were not moved stay automatic', probe.isNear((await probe.noteSpots(page))['pick-a-style'], auto['pick-a-style']));
  await page.waitForTimeout(500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/layout-after-save.png` });
  return { spots: await probe.noteSpots(page), ends: await probe.wireEnds(page) };
}

async function checkReload(page, saved) {
  await probe.openStage(page);
  const spots = await probe.noteSpots(page);
  const ends = await probe.wireEnds(page);
  const isSame = Object.keys(saved.spots).every((key) => probe.isNear(spots[key], saved.spots[key]));
  report.check('after a reload every note is at the saved place', isSame);
  const end = ends['say-what-it-does'], before = saved.ends['say-what-it-does'];
  report.check('after a reload the wire ends at the same part and point', end.target === before.target && probe.isNear(end.tip, before.tip, 1.5), `${end.target} ${JSON.stringify(end.tip)}`);
  return { spots, ends };
}

async function checkRemeasure(page, saved) {
  await page.keyboard.press('e');
  await page.click('[data-edit="remeasure"]');
  await page.waitForTimeout(800);
  const spots = await probe.noteSpots(page);
  const ends = await probe.wireEnds(page);
  const isSame = Object.keys(saved.spots).every((key) => probe.isNear(spots[key], saved.spots[key]));
  const isWireSame = Object.keys(saved.ends).every((key) => probe.isNear(ends[key].tip, saved.ends[key].tip, 2));
  report.check('Re-measure keeps the saved notes and the wire ends in place', isSame && isWireSame);
  report.check('Re-measure stays in edit mode', await probe.isEditing(page));
}

async function checkResetAll(page, auto) {
  await page.click('[data-edit="reset-all"]');
  const spots = await probe.noteSpots(page);
  report.check('Reset all puts every note at its automatic place', Object.keys(auto).every((key) => probe.isNear(spots[key], auto[key])));
  const count = await probe.updateCount(page);
  await page.click('[data-edit="save"]');
  await probe.waitForUpdate(page, count);
  report.check('saving after Reset all removes the component from the file', !(ID in JSON.parse(probe.readLayoutText() || '{}')));
}

(async () => {
  const kept = probe.keepLayoutFile();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await probe.openStage(page);
    await startClean(page, kept);
    await probe.openStage(page);
    report.check('the dev page has the Edit layout button', (await page.locator('.stage [data-act="edit-layout"]').count()) === 1);
    const auto = await probe.noteSpots(page);
    await checkDragAndControls(page, auto);
    await checkUndoAndReset(page, auto);
    await checkCancel(page, auto);
    const saved = await checkReload(page, await checkSave(page, auto));
    await checkSavedViews(page, report, saved);
    await probe.openStage(page);
    await checkRemeasure(page, saved);
    await checkResetAll(page, auto);
    await checkWires(page, report, SHOTS);
    await checkEndpoint(report, BASE);
    report.check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
  } catch (error) {
    report.check('layout editor', false, error.message.split('\n')[0]);
  } finally {
    probe.putBackLayoutFile(kept);
    await browser.close();
  }
  report.done();
})();
