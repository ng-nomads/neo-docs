/**
 * Layout editor checks: drag, controls, Undo, keys, Reset note and Cancel.
 * Used by run-layout-edit.cjs.
 */
const probe = require('./layout-probe.cjs');

/** Makes the drag checks. They write to `report`; `shots` is the folder for screenshots, or ''. */
function makeDragChecks(report, shots) {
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
    if (shots) await page.screenshot({ path: `${shots}/layout-edit-mode.png` });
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

  return { checkDragAndControls, checkUndoAndReset, checkCancel };
}

module.exports = { makeDragChecks };
