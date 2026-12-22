#!/usr/bin/env node
/**
 * Layout editor check. Needs `neo-docs dev` on BASE (http://localhost:8888/).
 * On `#/nn-button/overview` at 1400 x 900: edit mode (E), drag with live wires, controls not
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
const { makeDragChecks } = require('./layout-edit-drag.cjs');
const { makeSaveChecks } = require('./layout-edit-save.cjs');
const { checkSavedViews, checkEndpoint } = require('./layout-views.cjs');
const { checkWires } = require('./layout-wires.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const ID = `${PREFIX}-button`;
const SHOTS = process.env.LAYOUT_SHOTS || '';
const { checkDragAndControls, checkUndoAndReset, checkCancel } = makeDragChecks(report, SHOTS);
const { checkSave, checkReload, checkRemeasure, checkResetAll } = makeSaveChecks(report, SHOTS);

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
