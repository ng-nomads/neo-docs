#!/usr/bin/env node
/**
 * Dashboard check: the overview tiles, the drill-down lists, the item view, the relation tree
 * keys, the diagrams (class, composition, library map), the phone menu sheet, the lazy inventory on the component page and in the search, and the dashboard off option
 * (dev page and static build). Needs `neo-docs dev` on BASE.
 * Usage: node prototype/tools/checks/live-checks/dashboard/run-dashboard.cjs
 */
const { chromium, makeReport } = require('../live-browser.cjs');
const { openPage } = require('./dashboard-inventory.cjs');
const { checkOverview, checkList, checkItemView } = require('./dashboard-pages.cjs');
const { checkTreeKeys } = require('./dashboard-tree-check.cjs');
const { checkDiagrams } = require('./dashboard-diagram-check.cjs');
const { checkNarrow } = require('./dashboard-narrow-check.cjs');
const { checkComponentSection, checkSearchKind } = require('./dashboard-lazy-check.cjs');
const { checkDashboardOff, checkStaticBuild } = require('./dashboard-option-check.cjs');

const report = makeReport();

/** Runs one group of checks. A thrown error becomes one FAIL line, and the next group still runs. */
async function runGroup(name, group) {
  try {
    await group();
  } catch (error) {
    report.check(name, false, error.message.split('\n')[0]);
  }
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await openPage(browser, errors);
    await runGroup('overview', () => checkOverview(page, report));
    await runGroup('list', () => checkList(page, report));
    await runGroup('item view', () => checkItemView(page, report));
    await runGroup('tree keys', () => checkTreeKeys(page, report));
    await runGroup('diagrams', () => checkDiagrams(page, browser, errors, report));
    await runGroup('phone', () => checkNarrow(browser, errors, report));
    await runGroup('component section', () => checkComponentSection(browser, errors, report));
    await runGroup('search', () => checkSearchKind(browser, errors, report));
    await runGroup('dashboard off', () => checkDashboardOff(browser, errors, report));
    await runGroup('static build', () => checkStaticBuild(report));
    report.check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
  } finally {
    await browser.close();
  }
  report.done();
})();
