/**
 * Layout editor checks: Save, reload, Re-measure and Reset all.
 * Used by run-layout-edit.cjs.
 */
const { formatLayout } = require('../../../../../preview/tools/generate/layout-file.cjs');
const probe = require('./layout-probe.cjs');
const { PREFIX } = require('../library-names.cjs');

const ID = `${PREFIX}-button`;

/** Makes the save checks. They write to `report`; `shots` is the folder for screenshots, or ''. */
function makeSaveChecks(report, shots) {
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
    if (shots) await page.screenshot({ path: `${shots}/layout-after-save.png` });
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

  return { checkSave, checkReload, checkRemeasure, checkResetAll };
}

module.exports = { makeSaveChecks };
