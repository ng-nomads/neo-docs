/**
 * Layout editor check, part 3: the arrow handles. Hover shows the handles of a note; drag the tip
 * (it snaps to the part outline and stays outside the component), drag the bend (the hand-drawn
 * curve goes through it), the keys, Undo, Reset arrow, Cancel, Save and reload (the tip is at the
 * same place on the part), the playground and the presentation, Reset note, and the build (wire
 * data in, editor code out).
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { OUT } = require('../live-browser.cjs');
const { findForbidden } = require('../../../cli/site-build/build-site.cjs');
const probe = require('./layout-probe.cjs');

const KEY = 'say-what-it-does';
const SITE = path.join(OUT, 'layout-wire-site');
const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');
const grip = (kind) => `.wire-grips [data-grip-key="${KEY}"] [data-grip="${kind}"]`;

/** The wire of KEY on the last drawing, in stage px, plus the stage origin and scale on the page. */
const wireOf = (page) => page.evaluate((key) => {
  const stage = document.querySelector('.present-canvas .stage') || document.querySelector('.stage');
  const box = stage.getBoundingClientRect();
  return { ...window.neoDocsDev.wireGeometryOf(stage)[key], left: box.left, top: box.top, scale: box.width / stage.offsetWidth };
}, KEY);
const draftWire = async (page) => (JSON.parse(await probe.draftOffsets(page)) || {})[KEY]?.wire || null;
const lineOf = (page) => page.evaluate((key) => {
  const index = [...document.querySelectorAll('.stage .note')].findIndex((note) => note.dataset.noteKey === key);
  return document.querySelector(`.stage [data-wire="${index}"] .line`).getAttribute('d');
}, KEY);

/** Drags a handle to a page point; returns the wire path seen half way. */
async function dragGrip(page, kind, toX, toY) {
  const box = await page.locator(grip(kind)).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + toX) / 2, (y + toY) / 2, { steps: 5 });
  await page.waitForTimeout(60);
  const during = await lineOf(page);
  await page.mouse.move(toX, toY, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(120);
  return during;
}

/** Drags the tip to a point 30 px under the bottom edge of the part, a quarter along it. */
async function dragTipUnder(page) {
  const wire = await wireOf(page);
  const x = wire.left + (wire.part.x + wire.part.width * 0.25) * wire.scale;
  const y = wire.top + (wire.part.y + wire.part.height + 30) * wire.scale;
  return dragGrip(page, 'tip', x, y);
}

const isQuarterUnder = (tip) => !!tip && tip.edge === 'bottom' && Math.abs(tip.at - 0.25) <= 0.03;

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

/** Edits the tip and the bend, saves, reloads. Returns the saved wire. */
async function checkSaveAndReload(page, report) {
  await page.keyboard.press('e');
  await page.hover(`.note[data-note-key="${KEY}"] .note-title span`);
  await dragTipUnder(page);
  await page.locator(grip('bend')).focus();
  await page.keyboard.press('Shift+ArrowUp');
  const wire = await draftWire(page);
  const count = await probe.updateCount(page);
  await page.click('[data-edit="save"]');
  await probe.waitForUpdate(page, count);
  const line = `"${KEY}": { "dx": 0, "dy": 0, "wire": { "tip": { "edge": "bottom", "at": ${wire.tip.at} }, "bend": { "dx": 0, "dy": -40 } } }`;
  report.check('Save writes the wire settings on the note line', probe.readLayoutText().includes(line), JSON.stringify(wire));
  const saved = { anchor: (await wireOf(page)).anchor, tip: (await probe.wireEnds(page))[KEY].tip };
  await probe.openStage(page);
  const after = await wireOf(page);
  report.check('after a reload the tip is at the same place on the part', JSON.stringify(after.anchor) === JSON.stringify(wire.tip) && probe.isNear((await probe.wireEnds(page))[KEY].tip, saved.tip, 1.5), JSON.stringify(after.anchor));
  return wire;
}

async function checkViews(page, report, wire) {
  await probe.openStage(page, 'playground');
  report.check('the playground draws the saved arrow tip', JSON.stringify((await wireOf(page)).anchor) === JSON.stringify(wire.tip));
  await page.goto(page.url().replace('/playground', '/present'));
  await page.waitForSelector('.present-canvas .stage .note', { timeout: 15000 });
  await page.waitForTimeout(600);
  report.check('the presentation draws the saved arrow tip', JSON.stringify((await wireOf(page)).anchor) === JSON.stringify(wire.tip));
  await page.keyboard.press('Escape');
}

function checkBuild(report, wire) {
  execFileSync(process.execPath, [CLI, 'build', '--out', SITE], { stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
  const assets = path.join(SITE, 'assets');
  const layoutFile = fs.readdirSync(assets).find((name) => /^layout\.[0-9a-f]+\.js$/.test(name));
  const text = layoutFile ? fs.readFileSync(path.join(assets, layoutFile), 'utf8') : '';
  report.check('the build has the wire data', text.includes('"wire"') && text.includes(`"at": ${wire.tip.at}`), layoutFile || 'no layout asset');
  const main = fs.readdirSync(assets).find((name) => /^main\..*\.js$/.test(name));
  const isEditorOut = !findForbidden(SITE).length && !/wire-grip|bindWireMoves|showWireGrips/.test(fs.readFileSync(path.join(assets, main), 'utf8'));
  report.check('the build has no layout editor or arrow handle code', isEditorOut);
}

async function checkResetNote(page, report) {
  await probe.openStage(page);
  await page.keyboard.press('e');
  await page.locator(grip('tip')).focus();
  await page.keyboard.press('ArrowRight');
  await page.click('[data-edit="reset-note"]');
  report.check('Reset note also resets its arrow', !(JSON.parse(await probe.draftOffsets(page)) || {})[KEY]);
  const count = await probe.updateCount(page);
  await page.click('[data-edit="save"]');
  await probe.waitForUpdate(page, count);
}

/**
 * Runs the arrow checks on a stage with the automatic layout of the component. Ends with the
 * component out of the layout file again.
 */
async function checkWires(page, report, shots = '') {
  await probe.openStage(page);
  const autoEnds = await probe.wireEnds(page);
  await checkDrags(page, report, shots);
  await checkKeysAndResets(page, report, autoEnds);
  const wire = await checkSaveAndReload(page, report);
  await checkViews(page, report, wire);
  checkBuild(report, wire);
  await checkResetNote(page, report);
}

module.exports = { checkWires };
