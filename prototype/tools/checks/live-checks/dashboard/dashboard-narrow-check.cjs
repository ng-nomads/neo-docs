/**
 * Phone checks (390 px): the menu sheet has a top row (Components, Guides, Dashboard); Guides shows
 * the guide groups, a group shows its guides, "All groups" goes back; a long library map card shows
 * 6 children before "Show all".
 */
const { BASE } = require('../live-browser.cjs');

const count = (page, selector) => page.locator(selector).count();

async function checkSheet(page, report) {
  await page.goto(`${BASE}#/dashboard/map`);
  await page.waitForSelector('.map-section');
  await page.click('#navOpen');
  await page.waitForSelector('#navPanel .nav-switch');
  const parts = await page.$$eval('#navPanel .nav-switch-item', (items) => items.map((item) => item.textContent.trim()));
  report.check('phone: the menu sheet starts with Components, Guides and Dashboard', parts.join(',') === 'Components,Guides,Dashboard', parts.join(', '));
  await page.click('#navPanel [data-sheet="guides"]');
  await page.waitForSelector('#navPanel .nav-tab[data-guide-group]');
  const groups = await count(page, '#navPanel .nav-tab[data-guide-group]');
  report.check('phone: Guides shows the guide groups', groups > 0 && (await page.getAttribute('#navPanel [data-sheet="guides"]', 'aria-pressed')) === 'true', `${groups} groups`);
  await page.click('#navPanel .nav-tab[data-guide-group] >> nth=0');
  await page.waitForSelector('#navPanel .nav-items .nav-link[data-guide]');
  report.check('phone: a guide group shows its guides', (await page.locator('#navPanel').getAttribute('data-step')) === 'items');
  await page.click('#navPanel [data-act="guide-back"]');
  report.check('phone: "All groups" goes back to the guide groups', (await page.locator('#navPanel').getAttribute('data-step')) === 'groups');
  await page.click('#navPanel .nav-tab[data-guide-group] >> nth=0');
  const href = await page.getAttribute('#navPanel .nav-items .nav-link[data-guide] >> nth=0', 'href');
  await page.click('#navPanel .nav-items .nav-link[data-guide] >> nth=0');
  await page.waitForFunction((target) => location.hash === target, href, { timeout: 5000 }).catch(() => {});
  report.check('phone: a guide link opens the guide and closes the sheet', (await page.evaluate(() => location.hash)) === href && (await page.locator('#navPanel').isHidden()), href);
}

async function checkMapCap(page, report) {
  await page.goto(`${BASE}#/dashboard/map`);
  await page.waitForSelector('.map-section');
  const shown = await page.locator('.map-section >> nth=0').locator('.map-child').count();
  report.check('phone: a long map card shows 6 children, then "Show all"', shown === 6 && (await count(page, '.map-section >> nth=0 >> [data-map-more]')) === 1, `${shown}`);
}

async function checkNarrow(browser, errors, report) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await checkSheet(page, report);
  await checkMapCap(page, report);
  await context.close();
}

module.exports = { checkNarrow };
