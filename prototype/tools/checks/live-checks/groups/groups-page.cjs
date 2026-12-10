/**
 * The page part of the groups check: what the header menu, the breadcrumbs and the search show for
 * the group paths of the library data. It works on any server address.
 */
const GROUP_TABS = '.nav-tab:not([data-group="/examples"])';

/** Opens the header menu (at the group of the open page) and waits for the group tabs. */
async function openMenu(page) {
  if ((await page.getAttribute('#navOpen', 'aria-expanded')) !== 'true') await page.click('#navOpen');
  await page.waitForSelector(GROUP_TABS, { timeout: 10000 });
}

const closeMenu = (page) => page.keyboard.press('Escape');

/** The top groups of the header menu in the order shown: [{ label, count }]. */
async function topGroups(page) {
  await openMenu(page);
  const groups = await page.$$eval(GROUP_TABS, (tabs) => tabs.map((tab) => ({
    label: tab.querySelector('.nav-tab-label').textContent,
    count: Number(tab.querySelector('.nav-count').textContent),
  })));
  await closeMenu(page);
  return groups;
}

/** Opens the page of an entry and waits for the header menu button and the breadcrumbs. */
async function openEntry(page, port, entry) {
  await page.goto(`http://localhost:${port}/#/${entry.id}/overview`);
  await page.waitForSelector('#navOpen', { timeout: 60000 });
  await page.waitForSelector('.crumbs [aria-current="page"]', { timeout: 60000 });
}

/** The group crumbs of the page header, without the last one (the name). */
const crumbsOf = (page) => page.$$eval('.crumbs [data-crumb]', (crumbs) => crumbs.map((crumb) => crumb.textContent.trim()));

/** The group line that the search shows for an entry. */
async function searchLineOf(page, entry) {
  await page.click('#searchOpen');
  await page.fill('#searchInput', entry.className.replace(/Component$/, ''));
  await page.waitForSelector(`#searchList [data-id="${entry.id}"] .r-cat`, { timeout: 10000 });
  const line = await page.$eval(`#searchList [data-id="${entry.id}"] .r-cat`, (node) => node.textContent);
  await page.keyboard.press('Escape');
  return line;
}

/**
 * The labels of the groups that hold the entry in the header menu, from the top down: the selected
 * group tab, then the heading of the section that lists the entry ("Date Picker" or "A › B").
 */
async function menuPathOf(page, entry) {
  await openMenu(page);
  const path = await page.$eval(`.nav-items .nav-link[data-id="${entry.id}"]`, (link) => {
    const top = document.querySelector('.nav-tab[aria-selected="true"] .nav-tab-label').textContent;
    const head = link.closest('.nav-sub').querySelector('.nav-sub-head');
    return [top, ...(head ? head.textContent.split(' › ') : [])];
  });
  await closeMenu(page);
  return path;
}

module.exports = { topGroups, openEntry, crumbsOf, searchLineOf, menuPathOf };
