#!/usr/bin/env node
/**
 * Header check: the "Components" menu (keys, ARIA, sibling switcher), the search with its filters
 * (browse with no query, Kind and Group filters, keys) and the theme menu (mode, accent, saved
 * choice, no flash after a reload). Needs `neo-docs dev` on BASE.
 * Usage: node prototype/tools/checks/live-checks/header/run-header.cjs
 */
const fs = require('fs');
const { chromium, BASE, SHOTS, LIBRARY, makeReport } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const report = makeReport();
const START = LIBRARY.entries.find((entry) => entry.id === `${PREFIX}-text-input`) || LIBRARY.entries[0];
const activeOf = (page) => page.evaluate(() => {
  const active = document.activeElement;
  return { id: active.id, group: active.dataset.group || '', link: active.dataset.id || '', selected: active.getAttribute('aria-selected') };
});

async function checkMenuKeys(page) {
  await page.focus('#navOpen');
  await page.keyboard.press('ArrowDown');
  const opened = await activeOf(page);
  report.check('arrow down on "Components" opens the menu at the group of the page', opened.group === START.groupPath[0] && opened.selected === 'true', opened.group);
  report.check('the button tells that the menu is open', (await page.getAttribute('#navOpen', 'aria-expanded')) === 'true');
  await page.keyboard.press('ArrowDown');
  const next = await activeOf(page);
  report.check('arrow down selects the next group and shows its entries', next.group !== opened.group && next.selected === 'true' && await page.locator('#navItems .nav-link').count() > 0, next.group);
  await page.keyboard.press('ArrowRight');
  const link = await activeOf(page);
  report.check('arrow right moves into the entries', !!link.link, link.link);
  await page.keyboard.press('Escape');
  report.check('Esc closes the menu and gives the focus back', (await page.isHidden('#navPanel')) && (await activeOf(page)).id === 'navOpen');
  await page.click('#navOpen');
  await page.click(`#navItems .nav-link[data-id]:not([aria-current]) >> nth=0`);
  await page.waitForFunction((id) => !location.hash.includes(id), START.id);
  report.check('a click on an entry opens its page and closes the menu', await page.isHidden('#navPanel'), await page.evaluate(() => location.hash));
}

async function checkSiblings(page) {
  await page.goto(`${BASE}#/${START.id}/overview`);
  await page.waitForSelector('#siblingOpen');
  await page.click('#siblingOpen');
  const focused = await activeOf(page);
  report.check('the last crumb opens the siblings with the open page focused', focused.link === START.id, focused.link);
  await page.keyboard.press('ArrowDown');
  const sibling = (await activeOf(page)).link;
  await page.keyboard.press('Enter');
  await page.waitForFunction((id) => location.hash.includes(id) && document.querySelector('.crumbs [aria-current]'), sibling);
  report.check('Enter on a sibling opens it', true, sibling);
}

async function checkSearch(page) {
  await page.click('#page h1'); // The live preview frame can hold the focus; keys go to the shell page.
  await page.keyboard.press('/');
  await page.waitForSelector('#searchDialog[open] #searchList [role=option]');
  const total = await page.locator('#searchList [role=option]').count();
  const guides = await page.evaluate(() => (window.NEO_GUIDES ? window.NEO_GUIDES.count : 0)); // Guides browse too (PLAN.md 4.g).
  report.check('"/" opens the search; no query lists every entry and guide (browse)', total === LIBRARY.entries.length + guides, `${total} = ${LIBRARY.entries.length} entries + ${guides} guides`);
  await page.click('#facet-kind');
  await page.click('.facet-option[data-value="directive"]');
  await page.keyboard.press('Escape');
  const directives = LIBRARY.entries.filter((entry) => entry.kind === 'directive').length;
  const heads = await page.$$eval('#searchList .r-head', (nodes) => nodes.map((node) => node.firstChild.textContent));
  report.check('the Kind filter keeps only directives, grouped by kind', (await page.locator('#searchList [role=option]').count()) === directives && heads.join() === 'Directives', `${heads}`);
  await page.click('[data-act="clear-facets"]');
  await page.fill('#searchInput', 'button');
  await page.keyboard.press('ArrowDown');
  const active = await page.getAttribute('#searchInput', 'aria-activedescendant');
  report.check('arrow down moves the active result', active === 'sr-1', active);
  await page.keyboard.press('Escape');
  report.check('Esc closes the search', !(await page.evaluate(() => document.querySelector('#searchDialog').open)));
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  report.check('Ctrl/Cmd+K opens the search', await page.evaluate(() => document.querySelector('#searchDialog').open));
  await page.keyboard.press('Escape');
}

async function checkTheme(page) {
  await page.click('#themeOpen');
  await page.click('[data-mode="dark"]');
  await page.click('[data-accent="teal"]');
  await page.keyboard.press('Escape');
  const before = await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()]);
  report.check('the theme menu sets dark mode and the accent', before[0] === 'dark' && before[1] !== '#a8c7ff', before.join(' '));
  await page.reload();
  const early = await page.evaluate(() => document.documentElement.dataset.accent + ' ' + document.documentElement.dataset.theme);
  report.check('the choice is kept after a reload, set before the page script runs', early === 'teal dark', early);
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/header-theme-teal-dark.png` });
  await page.evaluate(() => { localStorage.removeItem('neo-theme'); localStorage.removeItem('neo-accent'); });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${BASE}#/${START.id}/overview`);
    await page.waitForSelector('.crumbs [aria-current="page"]', { timeout: 60000 });
    await checkMenuKeys(page);
    await checkSiblings(page);
    await checkSearch(page);
    await checkTheme(page);
    report.check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
  } catch (error) {
    report.check('header check', false, error.message.split('\n')[0]);
  } finally {
    await browser.close();
  }
  report.done();
})();
