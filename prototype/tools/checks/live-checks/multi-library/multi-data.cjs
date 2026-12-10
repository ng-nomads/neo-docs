/**
 * Multi-library check, part 2: the search scope (the library on screen by default; the other
 * indexes load only when the Library filter asks for them), the all-libraries dashboard, and the
 * relation links from one library to another.
 */
const { openPage } = require('./multi-routes.cjs');

const SEARCH_INDEX = /data\/libraries\/([^/]+)\/search\.js/;

async function searchRows(page) {
  await page.waitForTimeout(500);
  return page.$$eval('#searchList .r-row .r-cat', (all) => all.map((one) => one.textContent.trim()));
}

async function checkSearch(page, { base, report }) {
  const loaded = [];
  page.on('request', (request) => { const match = request.url().match(SEARCH_INDEX); if (match) loaded.push(match[1]); });
  await openPage(page, `${base}#/ui-core/nn-button/overview`);
  await page.click('#searchOpen');
  await page.keyboard.type('nn');
  const own = await searchRows(page);
  const facet = await page.textContent('#facet-library').catch(() => '');
  report.check('the search covers the library on screen by default', own.length > 0 && own.every((row) => row.startsWith('@ng-nomads/ui-core')) && /@ng-nomads\/ui-core/.test(facet || ''), `${own.length} rows; ${facet}`);
  report.check('no other search index loads by default', loaded.length === 0, loaded.join(', ') || 'none');
  await page.click('#facet-library');
  await page.click('.facet-option[data-value="ui-forms"]');
  const two = await searchRows(page);
  report.check('the Library filter adds a library and loads its index then', loaded.join() === 'ui-forms' && two.some((row) => row.startsWith('@ng-nomads/ui-forms')) && !two.some((row) => row.startsWith('@ng-nomads/ui-charts')), `loaded ${loaded.join(', ')}; ${two.length} rows`);
  if (!(await page.isVisible('.facet-option[data-value="*"]'))) await page.click('#facet-library');
  await page.click('.facet-option[data-value="*"]');
  const all = await searchRows(page);
  report.check('"All libraries" searches every library', all.some((row) => row.startsWith('@ng-nomads/ui-charts')) && loaded.includes('ui-charts'), `${all.length} rows`);
  await page.keyboard.press('Escape');
}

async function checkSiteDashboard(page, { base, report }) {
  await openPage(page, `${base}#/dashboard`);
  const rows = await page.$$eval('.lib-table tbody tr', (all) => all.map((row) => [...row.cells].map((cell) => cell.textContent.trim())));
  const core = rows.find((cells) => cells[0].startsWith('@ng-nomads/ui-core')) || [];
  report.check('the all-libraries dashboard has one row per library', rows.length === 3, rows.map((cells) => cells[0].split(' ')[0]).join(', '));
  report.check('the dashboard counts the use from other libraries', core[core.length - 1] === '3', core.join(' | '));
  const boxes = await page.$$eval('.lib-deps-card a, .lib-panels svg a', (all) => all.map((one) => one.getAttribute('href') || one.getAttribute('xlink:href')));
  report.check('the dependency diagram links each library', boxes.filter(Boolean).length >= 3, boxes.join(' '));
}

async function checkCrossLinks(page, { base, report }) {
  await openPage(page, `${base}#/ui-core/dashboard/item/component:nn-button`);
  await page.waitForSelector('.access-line');
  const access = await page.textContent('.access-line');
  report.check('the item names its entry point and the re-export', /@ng-nomads\/ui-core/.test(access || '') && /also from @ng-nomads\/ui-forms/.test(access || ''), access);
  const link = await page.$('a[href^="#/ui-forms/dashboard/item/"]');
  report.check('the relations link to an entity of another library', !!link);
  if (!link) return;
  await Promise.all([page.waitForEvent('load'), link.click()]);
  await page.waitForSelector('#page h1');
  const title = await page.textContent('#page h1');
  report.check('the link opens the other library', page.url().includes('#/ui-forms/dashboard/item/') && /TextField/.test(title || ''), `${page.url()} ${title}`);
}

module.exports = { checkSearch, checkSiteDashboard, checkCrossLinks };
