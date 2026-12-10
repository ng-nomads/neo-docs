/**
 * Dashboard page checks: the overview tiles and health figures, the drill-down list (access,
 * filter, sort) and the item view with its relation tree sections.
 */
const fs = require('fs');
const { BASE, SHOTS } = require('../live-browser.cjs');
const { INVENTORY, usedByOf, entitiesOfKind, formatCount, mostUsedOfKind, openItem } = require('./dashboard-inventory.cjs');
const { PREFIX } = require('../library-names.cjs');
const { createExternalMatcher } = require('../../../extract/inventory/relations/exclude-externals.cjs');

const STATS = INVENTORY.stats;

/** Reads the tiles into { kind: { total, split } }. */
const readTiles = (page) => page.$$eval('a.dash-tile', (tiles) => Object.fromEntries(tiles.map((tile) => [
  tile.dataset.kind,
  { total: tile.querySelector('.tile-value').textContent.trim(), split: tile.querySelector('.tile-split').textContent.trim() },
])));

async function checkOverview(page, report) {
  await page.goto(`${BASE}#/dashboard`);
  await page.waitForSelector('a.dash-tile');
  await page.waitForFunction(() => !document.body.textContent.includes('Loading the split'), null, { timeout: 30000 });
  const tiles = await readTiles(page);
  const wrong = Object.entries(STATS.byKind).filter(([kind, count]) => {
    const tile = tiles[kind];
    const split = `${formatCount(count.public)} public · ${formatCount(count.internal)} internal`;
    return !tile || tile.total !== formatCount(count.total) || (count.total > 0 && tile.split !== split);
  }).map(([kind]) => kind);
  report.check('overview tiles show the total and the public and internal split of every kind', !wrong.length && Object.keys(tiles).length > 0, wrong.join(', '));
  const figures = await page.$$eval('a.dash-figure', (nodes) => Object.fromEntries(nodes.map((node) => [node.dataset.health, node.querySelector('.figure-value').textContent.trim()])));
  const expected = { undocumented: STATS.totals.undocumented, deprecated: STATS.totals.deprecated, unreferenced: STATS.unreferenced.length };
  const differing = Object.keys(expected).filter((key) => figures[key] !== formatCount(expected[key]));
  report.check('health figures equal the undocumented, deprecated and unreferenced counts', !differing.length, JSON.stringify(figures));
  await checkHiddenNote(page, report);
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/dashboard-overview.png` });
}

/**
 * `relations.exclude`: the live suite has no config variant, so this checks the data the site has.
 * With patterns, no external node matches one and the summary says how many were hidden; with no
 * patterns there is no note. (The pattern rules have their own unit tests.)
 */
async function checkHiddenNote(page, report) {
  const hidden = STATS.hiddenExternals;
  const note = page.locator('[data-hidden-externals]');
  if (!hidden || !hidden.count) {
    report.check('no relations.exclude hit: the summary has no hidden-items note', (await note.count()) === 0);
    return;
  }
  const matches = createExternalMatcher(hidden.patterns);
  const left = INVENTORY.externals.filter((external) => !external.isExcluded && matches(external)).map((external) => external.id);
  report.check('relations.exclude: no external node of the inventory matches a pattern', !left.length, left.slice(0, 3).join(', '));
  report.check('relations.exclude: the summary says how many items are hidden', (await note.textContent()).trim() === `${formatCount(hidden.count)} external ${hidden.count === 1 ? 'item' : 'items'} hidden by relations.exclude.`);
}

const rowCount = (page) => page.locator('.list-table tbody tr').count();

async function checkList(page, report) {
  await page.click('a.dash-tile[data-kind="interface"]');
  await page.waitForFunction(() => location.hash === '#/dashboard/interface' && document.querySelector('.list-table tbody tr'));
  const { total, internal } = STATS.byKind.interface;
  report.check('the Interfaces tile opens the list with one row per interface', (await rowCount(page)) === total, `${await rowCount(page)} of ${total}`);
  await page.click('[data-list-access="internal"]');
  await page.waitForFunction((count) => document.querySelectorAll('.list-table tbody tr').length === count, internal);
  report.check('the Internal switch keeps only the internal interfaces', (await rowCount(page)) === internal, `${internal}`);
  await page.click('[data-list-access="all"]');
  const name = entitiesOfKind('interface')[0].name;
  await page.fill('#listFilter', name);
  await page.waitForFunction((count) => document.querySelectorAll('.list-table tbody tr').length < count, total);
  const narrowed = await rowCount(page);
  report.check('filter text narrows the rows', narrowed >= 1 && narrowed < total, `${narrowed} for "${name}"`);
  await page.fill('#listFilter', '');
  await page.click('[data-list-sort="used-by"]');
  const best = mostUsedOfKind('interface');
  await page.waitForFunction((count) => document.querySelectorAll('.list-table tbody tr').length === count, total);
  const first = await page.locator('.list-table tbody tr >> nth=0').locator('.list-used').textContent();
  report.check('sort by used-by puts the most used interface first', first.trim() === formatCount(usedByOf(best.id)), `${first.trim()} (${best.name})`);
}

async function checkItemView(page, report) {
  const best = mostUsedOfKind('interface');
  await page.goto(`${BASE}#/dashboard/interface`);
  await page.waitForSelector('.list-table tbody tr');
  await page.click(`.list-name a[href="#/dashboard/item/${encodeURIComponent(best.id)}"]`);
  await page.waitForSelector('#itemTree .rtree-relations');
  const heading = (await page.textContent('h1')).trim();
  report.check('a list row opens the item view with the entity name as heading', heading === best.name, heading);
  await openItem(page, `component:${PREFIX}-text-input`);
  const used = await page.locator('[data-key="section:used-by"] > .rtree-row .rtree-section-count').textContent();
  report.check('the Used by section counts the distinct incoming entities', Number(used) === usedByOf(`component:${PREFIX}-text-input`), `${used} of ${usedByOf('component:${PREFIX}-text-input')}`);
  const openable = await page.locator('[data-key="section:encompasses"] li[aria-expanded]').count();
  report.check('the Encompasses section has at least one node that can open', openable > 0, `${openable}`);
  await page.screenshot({ path: `${SHOTS}/dashboard-item.png` });
}

module.exports = { checkOverview, checkList, checkItemView };
