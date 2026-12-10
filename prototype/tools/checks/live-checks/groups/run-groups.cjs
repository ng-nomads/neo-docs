#!/usr/bin/env node
/**
 * Groups check: the header menu is grouped by the documentation tag, then by the story title, then by the
 * folder. Needs `neo-docs dev` on BASE for the story-based part. The tag part makes a scratch copy of
 * the library (never the library itself), adds a tag to one class and runs its own dev server on PORT.
 * Usage: node prototype/tools/checks/live-checks/groups/run-groups.cjs [--keep]
 */
const fs = require('fs');
const { chromium, BASE, SHOTS, LIBRARY, makeReport } = require('../live-browser.cjs');
const { topGroups, openEntry, crumbsOf, searchLineOf, menuPathOf } = require('./groups-page.cjs');
const { startTaggedServer, TAG_PATH } = require('./groups-scratch.cjs');

const PORT = 8896;
const report = makeReport();
const basePort = Number(new URL(BASE).port || 80);
const deepStory = LIBRARY.entries.find((entry) => entry.groupSource === 'story' && entry.groupPath.length > 1);
const bySource = (source) => LIBRARY.entries.filter((entry) => entry.groupSource === source);

async function checkStoryGroups(page) {
  await openEntry(page, basePort, deepStory);
  const groups = await topGroups(page);
  const labels = groups.map((group) => group.label);
  const order = LIBRARY.groupOrder.filter((label) => labels.includes(label));
  report.check('the listed groups come first, in the order of the config', order.length > 0 && JSON.stringify(labels.slice(0, order.length)) === JSON.stringify(order), labels.join(', '));
  const rest = labels.slice(order.length);
  report.check('the other groups follow, A to Z', JSON.stringify(rest) === JSON.stringify([...rest].sort((first, second) => first.localeCompare(second))), rest.join(', '));
  const top = deepStory.groupPath[0];
  const expectedCount = LIBRARY.entries.filter((entry) => entry.groupPath && entry.groupPath[0] === top).length;
  report.check(`the group "${top}" counts its story entries`, groups.find((group) => group.label === top)?.count === expectedCount, `${expectedCount} expected`);
  report.check('the common story root is not a group', !labels.some((label) => /^Enterprise Components$/.test(label)), labels.join(', '));
  report.check('entries with no story keep their folder group', bySource('folder').length === 0 || labels.includes('Atoms') || labels.includes('Molecules'), `${bySource('folder').length} entries by folder`);
  const path = await menuPathOf(page, deepStory);
  report.check('a deep story path nests in the header menu', JSON.stringify(path) === JSON.stringify(deepStory.groupPath), path.join(' > '));
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.click('#navOpen');
  await page.screenshot({ path: `${SHOTS}/groups-menu.png` });
  await page.keyboard.press('Escape');
}

async function checkNamePaths(page) {
  const crumbs = await crumbsOf(page);
  report.check('the page header shows the group path', JSON.stringify(crumbs) === JSON.stringify(deepStory.groupPath), crumbs.join(' > '));
  const line = await searchLineOf(page, deepStory);
  report.check('the search result shows the group path', line === deepStory.groupPath.join(' › '), line);
}

async function checkTagOverride(page) {
  const run = await startTaggedServer({ entry: deepStory, port: PORT });
  try {
    const library = JSON.parse(fs.readFileSync(run.dataFile, 'utf8'));
    const entry = library.entries.find((one) => one.id === deepStory.id);
    report.check('the data has the tag path and its source', entry.groupSource === 'tag' && entry.groupPath.join('/') === TAG_PATH, `${entry.groupSource} ${entry.groupPath}`);
    await openEntry(page, PORT, entry);
    const path = await menuPathOf(page, entry);
    // A group with one entry shows as a plain item of its parent, so the menu path is the top group.
    report.check('a tag overrides the story group in the header menu', path[0] === TAG_PATH.split('/')[0] && !path.includes(deepStory.groupPath[0]), path.join(' > '));
    report.check('the page header shows the tag path', (await crumbsOf(page)).join('/') === TAG_PATH);
    report.check('the search result shows the tag path', (await searchLineOf(page, entry)) === TAG_PATH.split('/').join(' › '));
  } finally {
    run.server.stop();
    if (!process.argv.includes('--keep')) run.scratch.remove();
  }
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  try {
    await checkStoryGroups(page);
    await checkNamePaths(page);
    await checkTagOverride(page);
  } catch (error) {
    report.check('groups check', false, error.message.split('\n')[0]);
  } finally {
    await browser.close();
  }
  report.done();
})();
