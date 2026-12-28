/**
 * Layout editor check, part 3 (main run): the arrow handles. Hover shows the handles of a note; drag the tip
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

const SITE = path.join(OUT, 'layout-wire-site');
const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');
const { KEY, grip, wireOf, draftWire, dragTipUnder } = require('./layout-wire-helpers.cjs');
const { checkDrags, checkKeysAndResets } = require('./layout-wire-drags.cjs');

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
