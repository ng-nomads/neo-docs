#!/usr/bin/env node
/**
 * Multi-library check (docs/MULTI-LIBRARY.md 7): starts its own `neo-docs dev --shell-only` for
 * the test site trial-multi/ (the angular-cli fixture, 3 libraries) on a free port, then checks the
 * switcher, the routes and old links, the libraries home, the search scope, the all-libraries
 * dashboard and the links between libraries. It also checks that the one-library site on BASE
 * (:8888) has no switcher and no prefix. It stops its server at the end.
 * Usage: node prototype/tools/checks/live-checks/multi-library/run-multi-library.cjs
 */
const { chromium, BASE, makeReport } = require('../live-browser.cjs');
const { startMultiServer } = require('./multi-server.cjs');
const { checkHome, checkSwitcher, checkRoutes, checkPhone, checkOneLibrary } = require('./multi-routes.cjs');
const { checkSearch, checkSiteDashboard, checkCrossLinks } = require('./multi-data.cjs');

const report = makeReport();
const STEPS = [checkHome, checkSwitcher, checkRoutes, checkSearch, checkSiteDashboard, checkCrossLinks, checkOneLibrary];

(async () => {
  let server = null;
  const browser = await chromium.launch();
  try {
    server = await startMultiServer();
    const context = { base: server.base, oneBase: BASE, report };
    for (const step of STEPS) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.on('pageerror', (error) => report.check(`no script error (${step.name})`, false, error.message));
      await step(page, context).catch((error) => report.check(step.name, false, error.message.split('\n')[0]));
      await page.close();
    }
    await checkPhone(browser, context).catch((error) => report.check('checkPhone', false, error.message.split('\n')[0]));
  } catch (error) {
    report.check('multi-library site', false, error.message.split('\n')[0]);
  } finally {
    await browser.close();
    if (server) server.stop();
    report.done();
  }
})();
