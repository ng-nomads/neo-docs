/**
 * The page checks of the Bundle suite: the header item only with the analysis, the summary and the
 * tables, sorting, the treemap zoom in and out (mouse and keyboard), and the phone width.
 */
const SHOWN = { timeout: 15000 };

/** Opens the Bundle page and waits for the treemap tiles. */
async function openBundle(page, url) {
  await page.goto(`${url}#/bundle`);
  await page.waitForSelector('.tm-frame .tm-cell', SHOWN);
}

async function checkOff(page, url, report) {
  await page.goto(`${url}#/dashboard`);
  await page.reload();
  await page.waitForSelector('.top-nav #dashboardLink', SHOWN);
  const state = await page.evaluate(() => ({ link: !!document.querySelector('#bundleLink'), meta: !!document.querySelector('meta[name="neo-data-bundle"]') }));
  report.check('off: no Bundle header item and no data meta tag', !state.link && !state.meta, JSON.stringify(state));
  await page.goto(`${url}#/bundle`);
  await page.waitForTimeout(500);
  report.check('off: #/bundle draws no Bundle page', (await page.locator('.bundle-page').count()) === 0);
}

async function checkPage(page, url, report) {
  await page.goto(`${url}#/dashboard`);
  await page.reload();
  await page.waitForSelector('#bundleLink', SHOWN);
  report.check('on: the header has the Bundle item after Dashboard', (await page.$$eval('.top-nav .top-link', (links) => links.map((link) => link.id).join(','))).endsWith('dashboardLink,bundleLink'));
  await page.click('#bundleLink');
  await page.waitForSelector('.tm-frame .tm-cell', SHOWN);
  report.check('on: the Bundle item is the current page', (await page.getAttribute('#bundleLink', 'aria-current')) === 'page');
  const facts = await page.evaluate(() => ({
    figures: [...document.querySelectorAll('.bundle-figure .figure-label')].map((label) => label.textContent),
    chunks: document.querySelectorAll('[data-table="chunks"] tbody tr').length,
    packages: [...document.querySelectorAll('[data-table="packages"] tbody .bundle-name')].map((cell) => cell.textContent),
    inputs: document.querySelectorAll('[data-table="inputs"] tbody tr').length,
    budgets: document.querySelectorAll('.bundle-status').length,
    routes: [...document.querySelectorAll('[data-table="chunks"] tbody code')].map((cell) => cell.textContent),
  }));
  report.check('summary: Initial, Lazy, Chunks, Budgets', facts.figures.join(',') === 'Initial,Lazy,Chunks,Budgets', facts.figures.join(','));
  report.check('chunks table with routes of the lazy chunks', facts.chunks >= 4 && ['/reports', '/settings', '/about'].every((route) => facts.routes.includes(route)), `${facts.chunks} rows; ${facts.routes.join(' ')}`);
  report.check('packages table has @angular/core and "your code"', facts.packages.includes('@angular/core') && facts.packages.includes('your code'), facts.packages.join(', '));
  report.check('biggest source files and budgets are shown', facts.inputs > 0 && facts.inputs <= 20 && facts.budgets > 0, `${facts.inputs} inputs, ${facts.budgets} budgets`);
}

async function checkSort(page, report) {
  const firstFile = () => page.textContent('[data-table="chunks"] tbody tr:first-child .bundle-path');
  const before = await firstFile();
  await page.click('[data-table="chunks"] .sort-btn[data-sort-key="raw"]');
  const ascending = await firstFile();
  const sortState = await page.getAttribute('[data-table="chunks"] th[aria-sort]', 'aria-sort');
  report.check('sort: a second click on Raw sorts smallest first', before !== ascending && sortState === 'ascending', `${before} -> ${ascending} (${sortState})`);
  await page.focus('[data-table="packages"] .sort-btn[data-sort-key="name"]');
  await page.keyboard.press('Enter');
  const names = await page.$$eval('[data-table="packages"] tbody .bundle-name', (cells) => cells.map((cell) => cell.textContent));
  report.check('sort: Enter on Package sorts the names A to Z', names.join() === [...names].sort((a, b) => a.localeCompare(b)).join(), names.slice(0, 3).join(', '));
}

async function checkTreemap(page, report) {
  const crumbs = () => page.locator('.tm-trail > *:not(.ms)').count();
  const first = await page.getAttribute('.tm-frame button >> nth=0', 'aria-label');
  await page.click('.tm-frame button >> nth=0');
  report.check('treemap: a click on a chunk opens its packages', (await crumbs()) === 2, first);
  await page.focus('.tm-frame button >> nth=0');
  await page.keyboard.press('Enter');
  report.check('treemap: Enter on a package opens its files', (await crumbs()) === 3 && (await page.locator('.tm-frame .tm-tile').count()) > 0);
  const overlaps = await page.$$eval('.tm-frame .tm-cell:not([hidden])', (cells) => {
    const boxes = cells.map((cell) => cell.getBoundingClientRect());
    let count = 0;
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) count += 1; }));
    return count;
  });
  report.check('treemap: no two tiles overlap', overlaps === 0, `${overlaps}`);
  await page.click('.tm-trail .tm-crumb >> nth=0');
  report.check('treemap: the trail goes back to all files', (await crumbs()) === 1);
}

async function checkPhone(browser, url, errors, report) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await openBundle(page, url);
  const layout = await page.evaluate(() => {
    const frame = document.querySelector('[data-table="chunks"]');
    return { pageWide: document.documentElement.scrollWidth, tableScrolls: frame.scrollWidth > frame.clientWidth, link: getComputedStyle(document.querySelector('#bundleLink')).display };
  });
  report.check('phone: the page is not wider than the screen; wide tables scroll in their frame', layout.pageWide <= 390 && layout.tableScrolls, JSON.stringify(layout));
  await page.click('#navOpen');
  await page.waitForSelector('#navPanel .nav-switch');
  const parts = await page.$$eval('#navPanel .nav-switch-item', (items) => items.map((item) => item.textContent.trim()));
  report.check('phone: the menu sheet has Bundle; the header item is hidden', parts.includes('Bundle') && layout.link === 'none', parts.join(', '));
  await context.close();
}

module.exports = { openBundle, checkOff, checkPage, checkSort, checkTreemap, checkPhone };
