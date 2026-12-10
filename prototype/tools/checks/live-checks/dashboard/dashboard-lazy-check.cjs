/**
 * Lazy inventory checks: the component page asks for the inventory only when the technical
 * section scrolls near, and the search loads it when the Kind filter picks Interface.
 */
const { BASE } = require('../live-browser.cjs');
const { INVENTORY, openPage } = require('./dashboard-inventory.cjs');
const { PREFIX, IMPORT_NAME } = require('../library-names.cjs');

const IMPORT_LINE = `import { TextInputComponent } from '${IMPORT_NAME}';`;
/** Tells if the address is the inventory data file, in dev or in a build. */
const isInventoryFile = (url) => /\/inventory(\.[0-9a-f]+)?\.js(on)?$/.test(new URL(url).pathname) && new URL(url).pathname.includes('/data/') || /\/assets\/inventory\./.test(url);
const COMPONENT_PAGE = `${BASE}#/${PREFIX}-text-input/overview`;

async function checkComponentSection(browser, errors, report) {
  const page = await openPage(browser, errors);
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(COMPONENT_PAGE);
  await page.waitForSelector('#tech');
  await page.waitForTimeout(1500);
  const isUnset = await page.evaluate(() => window.NEO_INVENTORY === undefined);
  report.check('no inventory request before the technical section scrolls near', isUnset && !requests.some(isInventoryFile), requests.filter(isInventoryFile).join(' '));
  await page.evaluate(() => document.querySelector('#tech').scrollIntoView({ behavior: 'instant' }));
  await page.waitForSelector('#techBody #pageTree .rtree-root', { timeout: 30000 });
  const line = (await page.textContent('#techBody .import-line code')).trim();
  const isPublic = await page.locator('#techBody .access-line.is-public').count();
  report.check('after the scroll the tree shows the public root and the import line', isPublic === 1 && line === IMPORT_LINE, line);
  await page.context().close();
}

async function checkSearchKind(browser, errors, report) {
  const page = await openPage(browser, errors);
  await page.goto(COMPONENT_PAGE);
  await page.waitForSelector('#searchOpen');
  await page.click('#searchOpen');
  await page.click('#facet-kind');
  await page.click('.facet-option[data-value="interface"]');
  const expected = INVENTORY.stats.byKind.interface.total;
  await page.waitForFunction((count) => document.querySelectorAll('#searchList [role=option]').length === count, expected, { timeout: 30000 }).catch(() => {});
  const rows = await page.locator('#searchList [role=option]').count();
  report.check('the Kind filter "Interface" loads the inventory and lists every interface', rows === expected, `${rows} of ${expected}`);
  await page.click('#searchInput');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash.startsWith('#/dashboard/item/'), null, { timeout: 5000 }).catch(() => {});
  const hash = await page.evaluate(() => location.hash);
  report.check('Enter on a search hit opens the item view of the entity', hash.startsWith('#/dashboard/item/interface'), hash);
  await page.context().close();
}

module.exports = { isInventoryFile, checkComponentSection, checkSearchKind };
