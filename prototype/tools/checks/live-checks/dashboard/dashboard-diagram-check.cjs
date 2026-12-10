/**
 * Diagram checks: the class diagram (boxes, line count, extends and implements, subclasses, a
 * click opens the item view), the composition diagram (the switch, a node that opens one more
 * level), the library map (sections, index, Show all, the kind filter) and the diagram on the
 * component page.
 */
const { BASE } = require('../live-browser.cjs');
const { INVENTORY, openItem, openPage, heritageLinkCount } = require('./dashboard-inventory.cjs');
const { PREFIX } = require('../library-names.cjs');

const HERITAGE = '#itemTree-heritage';
const COMPOSITION = '#itemTree-composition';
const count = (page, selector) => page.locator(selector).count();

async function checkClassDiagram(page, report) {
  await openItem(page, 'class:button-overlay-paged-source', 'diagram');
  const boxes = await count(page, `${HERITAGE} .diagram-box`);
  const lines = await count(page, `${HERITAGE} .diagram-svg .diagram-line`);
  const expected = heritageLinkCount('class:button-overlay-paged-source');
  report.check('the class diagram shows the chain up to the package class', boxes === 3 && (await count(page, `${HERITAGE} .diagram-box.is-external`)) === 1, `${boxes} boxes`);
  report.check('the class diagram has one line per inheritance link', lines === expected, `${lines} of ${expected}`);
  report.check('the class diagram has a text form for screen readers', (await count(page, `${HERITAGE} ul.visually-hidden li`)) === expected);
  await openItem(page, `pipe:${PREFIX}-date`, 'diagram');
  report.check('extends draws a solid line and implements a dashed one', (await count(page, `${HERITAGE} .diagram-svg .diagram-line.is-extends`)) === 1 && (await count(page, `${HERITAGE} .diagram-svg .diagram-line.is-implements`)) === 1);
  await openItem(page, 'directive:button-overlay-base', 'diagram');
  report.check('a base class shows its subclasses below it', (await count(page, `${HERITAGE} a.diagram-box.is-child`)) === 3);
  const target = await page.locator(`${HERITAGE} a.diagram-box >> nth=0`).getAttribute('data-diagram-id');
  await page.locator(`${HERITAGE} a.diagram-box >> nth=0`).click();
  await page.waitForFunction((id) => location.hash === `#/dashboard/item/${encodeURIComponent(id)}`, target, { timeout: 5000 }).catch(() => {});
  report.check('a click on a box opens its item view', await page.evaluate((id) => location.hash === `#/dashboard/item/${encodeURIComponent(id)}`, target), target);
}

async function checkComposition(page, report) {
  await openItem(page, `component:${PREFIX}-text-input`, 'diagram');
  report.check('the composition diagram has the entity in the middle', (await count(page, `${COMPOSITION} .diagram-box.is-root`)) === 1);
  const lines = await count(page, `${COMPOSITION} .diagram-svg .diagram-line`);
  const members = await count(page, `${COMPOSITION} a.diagram-box.is-member`);
  report.check('the composition diagram has one line per member', lines === members && lines > 0, `${lines} lines, ${members} members`);
  const control = page.locator(`${COMPOSITION} .diagram-control[aria-expanded="false"] >> nth=0`);
  const key = await control.getAttribute('data-key');
  await control.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${COMPOSITION} .diagram-box.is-child`);
  const opened = page.locator(`${COMPOSITION} .diagram-control[data-key="${key}"]`);
  report.check('Enter on "+" opens one more level in place', (await opened.getAttribute('aria-expanded')) === 'true' && (await count(page, `${COMPOSITION} .diagram-box.is-child`)) > 0, key);
  await page.click('#itemTree [data-show-as="tree"]');
  report.check('the Tree switch shows the tree', (await count(page, '#itemTree [role=treeitem]')) > 0 && (await count(page, COMPOSITION)) === 0);
}

async function checkLibraryMap(page, report) {
  await page.goto(`${BASE}#/dashboard`);
  await page.waitForSelector('.dash-map-link');
  await page.click('.dash-map-link');
  await page.waitForSelector('.map-section');
  const heritage = INVENTORY.edges.filter((edge) => edge.type === 'extends' || edge.type === 'implements');
  const bases = new Set(heritage.map((edge) => edge.to)).size;
  const sections = await count(page, '.map-section');
  report.check('the library map has one section per base', sections === bases, `${sections} of ${bases}`);
  report.check('the index lists every base', (await count(page, '.map-index-link')) === bases);
  report.check('nothing on the map is wider than the page', await page.evaluate(() => document.querySelector('#page').scrollWidth <= document.querySelector('#page').clientWidth + 1));
  const crowded = page.locator('.map-section >> nth=0');
  const before = await crowded.locator('.map-child').count();
  await page.locator('.map-section >> nth=0 >> [data-map-more]').click();
  await page.waitForFunction((was) => document.querySelector('.map-section').querySelectorAll('.map-child').length > was, before);
  report.check('a big section shows 12 children, then "Show all" lists them all', before === 12 && (await count(page, '.map-section >> nth=0 >> [data-map-more]')) === 0, `${before}`);
  await page.click('#mapFilter-kind');
  await page.click('#mapMenu-kind [data-value="pipe"]');
  await page.waitForFunction((was) => document.querySelectorAll('.map-section').length < was, sections);
  const kinds = await page.$$eval('.map-child .map-meta', (metas) => [...new Set(metas.map((meta) => meta.textContent.split(' · ')[0]))]);
  report.check('the Kind filter keeps only the children of that kind', kinds.length === 1 && kinds[0] === 'Pipe', kinds.join(', '));
  await page.click('[data-map-clear]');
  await page.waitForFunction((all) => document.querySelectorAll('.map-section').length === all, sections);
  const last = page.locator('.map-index-link').last();
  const target = await last.getAttribute('data-map-jump');
  await last.click();
  await page.waitForFunction((id) => document.activeElement?.dataset.baseId === id, target, { timeout: 5000 }).catch(() => {});
  report.check('an index link moves to its section', await page.evaluate((id) => document.activeElement?.dataset.baseId === id, target), target);
}

async function checkPageDiagram(browser, errors, report) {
  const page = await openPage(browser, errors);
  await page.goto(`${BASE}#/${PREFIX}-text-input/overview`);
  await page.waitForSelector('#tech');
  await page.evaluate(() => document.querySelector('#tech').scrollIntoView({ behavior: 'instant' }));
  await page.waitForSelector('#pageTree-heritage .diagram-svg', { timeout: 30000 });
  report.check('the component page shows the class diagram', (await count(page, '#pageTree-heritage .diagram-box.is-root')) === 1);
  await page.context().close();
}

async function checkDiagrams(page, browser, errors, report) {
  await checkClassDiagram(page, report);
  await checkComposition(page, report);
  await checkLibraryMap(page, report);
  await checkPageDiagram(browser, errors, report);
}

module.exports = { checkDiagrams };
