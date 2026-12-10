/**
 * The page part of the guides check, on the dev server: the Guides menu (what it lists and what it
 * leaves out, keys), the index, a guide page (body, headings, previous and next), the diagrams of
 * the mermaid guide (drawn, "View source", drawn again in dark mode), diagrams and a parse error in
 * component docs, and the search of a guide heading (opens at the heading, the window never scrolls).
 */
const path = require('path');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');

const GUIDE_DATA = require(path.join(path.dirname(readConfig().data), 'guides.json'));

const MERMAID_GUIDE = GUIDE_DATA.guides.find((guide) => guide.hasMermaid);
const LONG_GUIDE = GUIDE_DATA.guides.find((guide) => guide.headings.length >= 4 && !guide.hasMermaid);

/** The guide rows of the open menu, as [slug, title]. */
const menuLinks = (page) => page.$$eval('#guidePanel .nav-link[data-guide]', (links) => links.map((link) => [link.dataset.guide, link.querySelector('.guide-menu-title').textContent.trim()]));

async function checkMenu(page, report, base) {
  await page.goto(`${base}#/dashboard`);
  await page.waitForSelector('#guidesOpen:not([hidden])'); // The shell shows the button when it binds the menu.
  await page.focus('#guidesOpen');
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector('#guidePanel .nav-tab');
  const tabs = await page.$$eval('#guidePanel .nav-tab', (list) => list.map((tab) => tab.dataset.guideGroup));
  report.check('arrow down on "Guides" opens the menu with the top groups', tabs.length > 1 && (await page.getAttribute('#guidesOpen', 'aria-expanded')) === 'true', tabs.join(', '));
  const overview = await menuLinks(page);
  report.check('the menu lists CONTRIBUTING with the title "Contributing"', overview.some(([slug, title]) => slug === 'contributing' && title === 'Contributing'));
  await page.keyboard.press('ArrowDown');
  const docs = await menuLinks(page);
  const showAll = await page.$eval('#guidePanel .guide-menu-all', (link) => link.textContent.trim());
  report.check('the next group lists at most 10 docs folder files, then "Show all"', docs.some(([slug]) => slug === 'docs/faq') && docs.length <= 10 && /^Show all \d+ in Docs/.test(showAll), `${docs.length} rows; ${showAll}`);
  report.check('the tree has an ADR sub-group and no tab for a one-guide folder', tabs.includes('Docs/ADR') && !tabs.some((key) => key.split('/').length > 2), tabs.join(', '));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const adr = await menuLinks(page);
  report.check('the ADR sub-group lists the ADR guides', adr.length > 1 && adr.every(([slug]) => slug.startsWith('docs/adr/')), `${adr.length} guides`);
  const files = GUIDE_DATA.guides.map((guide) => guide.file);
  report.check('excluded files are not guides (CLAUDE.md, node_modules, dist)', !files.some((file) => /(^|\/)CLAUDE\.md$|node_modules|^dist\//.test(file)), `${files.length} guides`);
  await page.keyboard.press('ArrowRight');
  const focused = await page.evaluate(() => document.activeElement.dataset.guide || '');
  report.check('arrow right moves into the guides of the group', !!focused, focused);
  await page.keyboard.press('Escape');
  report.check('Esc closes the menu and gives the focus back', (await page.isHidden('#guidePanel')) && (await page.evaluate(() => document.activeElement.id)) === 'guidesOpen');
}

async function checkIndexAndPage(page, report, base) {
  await page.goto(`${base}#/guides`);
  await page.waitForSelector('.guide-row');
  const rows = await page.locator('.guide-row').count();
  report.check('#/guides lists every guide by group', rows === GUIDE_DATA.count, `${rows} rows, ${GUIDE_DATA.count} guides`);
  await page.goto(`${base}#/guides/${LONG_GUIDE.slug}`);
  await page.waitForSelector('#guideBody h2');
  const view = await page.evaluate(() => ({
    title: document.querySelector('.guide-head h1').textContent,
    toc: document.querySelectorAll('.guide-toc [data-heading]').length,
    steps: document.querySelectorAll('.guide-step').length,
    current: document.querySelector('#guidesOpen').getAttribute('aria-current'),
  }));
  report.check('a guide page shows the title, the body and "On this page"', view.title === LONG_GUIDE.title && view.toc > 0, `${view.title}, ${view.toc} headings`);
  report.check('a guide page links the previous or next guide of its group, and the menu button is marked', view.steps > 0 && view.current === 'page');
  await page.click('.guide-toc [data-heading] >> nth=2');
  await page.waitForTimeout(400);
  const moved = await page.evaluate(() => ({ main: document.getElementById('main').scrollTop, window: window.scrollY, hash: location.hash }));
  report.check('a heading link moves only the page area', moved.main > 0 && moved.window === 0 && moved.hash.includes('?at='), JSON.stringify(moved));
}

/** The fill of the first node box of the first diagram. */
const nodeFill = (page) => page.evaluate(() => {
  const shape = document.querySelector('figure.diagram svg .node rect, figure.diagram svg .node path, figure.diagram svg rect.actor');
  return shape ? getComputedStyle(shape).fill : '';
});

async function checkDiagrams(page, report, base) {
  await page.goto(`${base}#/guides/${MERMAID_GUIDE.slug}`);
  await page.waitForFunction(() => document.querySelectorAll('figure.diagram[data-state="drawn"] svg').length >= 2, null, { timeout: 20000 });
  report.check('a mermaid block in a guide renders an SVG diagram', true, MERMAID_GUIDE.file);
  await page.click('figure.diagram >> nth=0 >> [data-act="diagram-source"]');
  const source = await page.evaluate(() => {
    const figure = document.querySelector('figure.diagram');
    return { isOpen: !figure.querySelector('.diagram-source').hidden, text: figure.querySelector('.diagram-source pre').textContent };
  });
  report.check('"View source" shows the mermaid source', source.isOpen && source.text.startsWith('flowchart'), source.text.slice(0, 20));
  const lightFill = await nodeFill(page);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.waitForFunction((before) => {
    const shape = document.querySelector('figure.diagram svg .node rect, figure.diagram svg .node path, figure.diagram svg rect.actor');
    return shape && getComputedStyle(shape).fill !== before;
  }, lightFill, { timeout: 10000 }).catch(() => undefined);
  const darkFill = await nodeFill(page);
  report.check('the diagrams draw again with the dark theme colours', lightFill && darkFill && lightFill !== darkFill, `${lightFill} -> ${darkFill}`);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
}

async function checkComponentDocs(page, report, base) {
  await page.goto(`${base}#/dashboard`);
  const entryId = await page.evaluate(() => {
    const entry = window.NEO_LIBRARY.entries.find((candidate) => candidate.docs.length);
    entry.docs[0].html += '<pre class="code mermaid"><code class="lang-mermaid">flowchart TD\n  A[Start] --&gt; B[End]</code></pre>'
      + '<pre class="code mermaid"><code class="lang-mermaid">flowchart TD\n  A[Start --&gt;</code></pre>';
    return entry.id;
  });
  await page.evaluate((id) => { location.hash = `#/${id}/overview`; }, entryId);
  await page.waitForFunction(() => document.querySelectorAll('#mdBody figure.diagram:not([data-state="loading"])').length >= 2, null, { timeout: 20000 });
  const states = await page.$$eval('#mdBody figure.diagram', (figures) => figures.map((figure) => ({
    state: figure.dataset.state, error: figure.querySelector('.diagram-error').textContent, isSourceOpen: !figure.querySelector('.diagram-source').hidden,
  })));
  report.check('a mermaid block in component docs renders an SVG', states[0].state === 'drawn', entryId);
  report.check('a mermaid parse error shows the source and one error line', states[1].state === 'error' && states[1].isSourceOpen && /^The diagram has an error: /.test(states[1].error), states[1].error.slice(0, 70));
}

async function checkSearch(page, report, base) {
  const heading = MERMAID_GUIDE.headings[1];
  await page.goto(`${base}#/dashboard`);
  await page.keyboard.press('Control+k');
  await page.fill('#searchInput', heading.text.toLowerCase());
  await page.waitForSelector('#searchList [role=option]');
  const groups = await page.$$eval('#searchList .r-head', (heads) => heads.map((head) => head.textContent.trim()));
  const first = await page.evaluate(() => document.querySelector('#searchList [role=option] .r-text').textContent);
  report.check('the search finds a guide heading in the "Guides" group', groups.some((label) => /^Guides/.test(label)) && first === heading.text, `${groups.join(', ')}: ${first}`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((id) => location.hash.includes(`at=${id}`), heading.id);
  await page.waitForFunction(() => document.querySelectorAll('figure.diagram[data-state="drawn"]').length >= 2, null, { timeout: 20000 });
  await page.waitForTimeout(1700);
  const place = await page.evaluate((id) => {
    const main = document.getElementById('main');
    return { offset: Math.round(document.getElementById(id).getBoundingClientRect().top - main.getBoundingClientRect().top), window: window.scrollY };
  }, heading.id);
  report.check('a heading hit opens the guide at the heading; the window does not scroll', place.offset >= 0 && place.offset <= 40 && place.window === 0, JSON.stringify(place));
}

module.exports = { checkMenu, checkIndexAndPage, checkDiagrams, checkComponentDocs, checkSearch, MERMAID_GUIDE };
