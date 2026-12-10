/**
 * Relation tree key checks: one focus stop, Arrow keys, Home, End, Enter and "Show all".
 * It opens the item view of a component and moves over the tree the way a keyboard user does.
 */
const { INVENTORY, SHOW_LIMIT, usedByOf, openItem } = require('./dashboard-inventory.cjs');
const { PREFIX } = require('../library-names.cjs');

const TREE = '#itemTree';
const focusedKey = (page) => page.evaluate(() => document.activeElement.dataset.key || document.activeElement.dataset.showAll || '');
const focusStops = (page) => page.locator(`${TREE} [role=treeitem][tabindex="0"]`).count();

/** Presses ArrowDown until the focus is on a closed node below a section. Returns its key. */
async function moveToClosedNode(page) {
  for (let step = 0; step < 60; step += 1) {
    await page.keyboard.press('ArrowDown');
    const isClosedNode = await page.evaluate(() => {
      const focused = document.activeElement;
      return focused.getAttribute('aria-expanded') === 'false' && Number(focused.getAttribute('aria-level')) > 1;
    });
    if (isClosedNode) return focusedKey(page);
  }
  return '';
}

const keyOfEdge = (page, position) => page.evaluate((where) => {
  const items = [...document.querySelectorAll('#itemTree [role=treeitem]')];
  const last = items[where === 'first' ? 0 : items.length - 1];
  return last.dataset.key || last.dataset.showAll || '';
}, position);

async function checkArrowKeys(page, report) {
  await openItem(page, `component:${PREFIX}-text-input`);
  await page.locator(`${TREE} [role=treeitem][tabindex="0"]`).focus();
  const start = await focusedKey(page);
  report.check('exactly one tree item is a focus stop at the start', (await focusStops(page)) === 1, start);
  await page.keyboard.press('ArrowDown');
  const next = await focusedKey(page);
  report.check('arrow down moves the focus to the next item', !!next && next !== start, next);
  const closed = await moveToClosedNode(page);
  report.check('arrow down reaches a closed node', !!closed, closed);
  await page.keyboard.press('ArrowRight');
  const opened = page.locator(`${TREE} [data-key="${closed}"]`);
  report.check('arrow right opens a closed node and shows its children', (await opened.getAttribute('aria-expanded')) === 'true' && (await opened.locator(':scope > ul').count()) === 1);
  await page.keyboard.press('ArrowLeft');
  report.check('arrow left closes an open node', (await opened.getAttribute('aria-expanded')) === 'false');
  report.check('still one focus stop after the keys', (await focusStops(page)) === 1);
  return closed;
}

async function checkEdgeKeys(page, report, closed) {
  await page.keyboard.press('End');
  report.check('End moves the focus to the last item', (await focusedKey(page)) === (await keyOfEdge(page, 'last')));
  await page.keyboard.press('Home');
  report.check('Home moves the focus to the first item', (await focusedKey(page)) === (await keyOfEdge(page, 'first')));
  await page.locator(`${TREE} [data-key="${closed}"]`).focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash.startsWith('#/dashboard/item/'), null, { timeout: 5000 }).catch(() => {});
  const hash = await page.evaluate(() => location.hash);
  report.check('Enter on a node opens its item view', hash.startsWith('#/dashboard/item/') && !hash.includes(`${PREFIX}-text-input`), hash);
}

async function checkShowAll(page, report) {
  const crowded = INVENTORY.entities.find((entity) => entity.id === `component:${PREFIX}-icon`) || INVENTORY.entities.find((entity) => usedByOf(entity.id) > SHOW_LIMIT);
  await openItem(page, crowded.id);
  const group = `${TREE} [data-key="section:used-by"] > ul > li[role=treeitem]`;
  const more = page.locator(`${TREE} [data-show-all]`);
  report.check('a group with more than 12 nodes ends with a "Show all" item', (await more.count()) === 1 && (await page.locator(group).count()) === SHOW_LIMIT + 1, crowded.id);
  await more.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((limit) => document.querySelectorAll('#itemTree [data-key="section:used-by"] > ul > li').length > limit + 1, SHOW_LIMIT);
  report.check('Enter on "Show all" lists the whole group', (await more.count()) === 0 && (await page.locator(group).count()) > SHOW_LIMIT);
}

async function checkTreeKeys(page, report) {
  const closed = await checkArrowKeys(page, report);
  await checkEdgeKeys(page, report, closed);
  await checkShowAll(page, report);
}

module.exports = { checkTreeKeys };
