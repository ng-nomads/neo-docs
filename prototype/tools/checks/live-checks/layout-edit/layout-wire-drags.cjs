/** Layout editor check, part 3a: drag the arrow handles, then the keys, Reset arrow and Cancel. */
const probe = require('./layout-probe.cjs');
const { KEY, grip, wireOf, draftWire, lineOf, dragGrip, dragTipUnder, isQuarterUnder } = require('./layout-wire-helpers.cjs');

async function checkDrags(page, report, shots) {
  await page.keyboard.press('e');
  await page.hover(`.note[data-note-key="${KEY}"] .note-title span`);
  await page.waitForTimeout(200);
  const isShown = await page.evaluate((selector) => getComputedStyle(document.querySelector(selector).parentElement).opacity === '1', grip('tip'));
  report.check('hover on a note in edit mode shows its arrow handles', isShown);
  const before = await lineOf(page);
  const during = await dragTipUnder(page);
  const tip = (await draftWire(page) || {}).tip;
  report.check('the arrow follows the tip handle during the drag', during !== before);
  report.check('the tip snaps to the part outline: edge and fraction', isQuarterUnder(tip), JSON.stringify(tip));
  const root = await page.evaluate(() => { const stage = document.querySelector('.stage'); const box = window.neoDocsDev.componentBox(stage); const s = stage.getBoundingClientRect(); return (box.bottom - s.top) / (s.width / stage.offsetWidth); });
  report.check('the tip stays outside the component box', (await probe.wireEnds(page))[KEY].tip.y > root, `${(await probe.wireEnds(page))[KEY].tip.y} > ${root}`);
  const wire = await wireOf(page);
  await dragGrip(page, 'bend', wire.left + wire.middle.x * wire.scale, wire.top + (wire.middle.y - 48) * wire.scale);
  const bend = (await draftWire(page) || {}).bend;
  report.check('a bend drag stores the offset from the automatic middle', !!bend && Math.abs(bend.dx) <= 2 && Math.abs(bend.dy + 48) <= 2, JSON.stringify(bend));
  report.check('the bent arrow keeps the hand-drawn curve (cubic segments only)', /^M [-\d. ]+( C [-\d. ]+)+$/.test(await lineOf(page)));
  if (shots) { await page.hover(grip('bend')); await page.waitForTimeout(250); await page.screenshot({ path: `${shots}/layout-arrow-handles.png` }); }
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  const undone = await draftWire(page);
  report.check('Undo takes back the bend only', !!undone && !undone.bend && isQuarterUnder(undone.tip), JSON.stringify(undone));
}

async function checkKeysAndResets(page, report, autoEnds) {
  await page.locator(grip('tip')).focus();
  const at = (await draftWire(page)).tip.at;
  await page.keyboard.press('ArrowRight');
  const step = (await draftWire(page)).tip.at - at;
  await page.keyboard.press('Shift+ArrowRight');
  const bigStep = (await draftWire(page)).tip.at - at - step;
  report.check('arrow keys move the focused tip along its edge (Shift: larger steps)', step > 0 && bigStep > step * 3, `${step.toFixed(3)} ${bigStep.toFixed(3)}`);
  await page.locator(grip('bend')).focus();
  await page.keyboard.press('ArrowUp');
  report.check('arrow keys move the focused bend handle by 8 px', JSON.stringify((await draftWire(page)).bend) === '{"dx":0,"dy":-8}');
  await page.click('[data-edit="reset-arrow"]');
  await page.waitForTimeout(100);
  const ends = await probe.wireEnds(page);
  const left = await draftWire(page);
  report.check('Reset arrow puts the arrow back on its automatic route', !left && probe.isNear(ends[KEY].tip, autoEnds[KEY].tip, 1.5), `${JSON.stringify(left)} ${JSON.stringify(ends[KEY].tip)}`);
  await page.locator(grip('tip')).focus();
  await page.keyboard.press('ArrowDown');
  await page.dblclick(grip('tip'));
  report.check('double-click on a handle resets the arrow', !(await draftWire(page)));
  await page.keyboard.press('ArrowLeft');
  const fileBefore = probe.readLayoutText();
  await page.click('[data-edit="cancel"]');
  await page.waitForTimeout(100);
  report.check('Cancel puts the arrows back and does not write the file', probe.isNear((await probe.wireEnds(page))[KEY].tip, autoEnds[KEY].tip, 1.5) && probe.readLayoutText() === fileBefore);
}

module.exports = { checkDrags, checkKeysAndResets };
