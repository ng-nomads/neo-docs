/**
 * Helpers for the dashboard check. They read the inventory file from disk and work out the
 * numbers that the dashboard must show. They also open pages and wait for the item view.
 */
const fs = require('fs');
const path = require('path');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');
const { BASE } = require('../live-browser.cjs');

const INVENTORY = JSON.parse(fs.readFileSync(path.join(path.dirname(readConfig().data), 'inventory.json'), 'utf8'));
const SHOW_LIMIT = 12;

/** Used-by counts per entity id: the number of distinct entities with an edge to it. */
function usedByCounts() {
  const sources = new Map();
  INVENTORY.edges.forEach((edge) => {
    if (!sources.has(edge.to)) sources.set(edge.to, new Set());
    sources.get(edge.to).add(edge.from);
  });
  return new Map([...sources].map(([id, from]) => [id, from.size]));
}

const USED_BY = usedByCounts();
const usedByOf = (id) => USED_BY.get(id) || 0;
const entitiesOfKind = (kind) => INVENTORY.entities.filter((entity) => entity.kind === kind);
const formatCount = (count) => count.toLocaleString('en-US');

/** The entity with the most used-by entities among the entities of one kind. */
function mostUsedOfKind(kind) {
  return entitiesOfKind(kind).reduce((best, entity) => (usedByOf(entity.id) > usedByOf(best.id) ? entity : best));
}

/** A new browser page that collects its page errors into `errors`. */
async function openPage(browser, errors) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  return page;
}

/**
 * Opens the item view of an entity and waits until its relations are drawn. `view`: the view of
 * "Uses and used by" to switch to (the tree for the key checks, or the diagram).
 */
async function openItem(page, id, view = 'tree') {
  const entity = INVENTORY.entities.find((candidate) => candidate.id === id);
  await page.goto(`${BASE}#/dashboard/item/${encodeURIComponent(id)}`);
  await page.waitForFunction((name) => document.querySelector('h1')?.textContent.trim() === name && document.querySelector('#itemTree .rtree-relations'), entity.name, { timeout: 30000 });
  const button = page.locator(`#itemTree [data-diagram-act="view"][data-show-as="${view}"]`);
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await page.waitForSelector(`#itemTree .rtree-body.is-${view}`);
  return entity;
}

/** The inheritance links of an entity at full depth (up and down), as the diagram draws them. */
function heritageLinkCount(rootId) {
  const heritage = INVENTORY.edges.filter((edge) => edge.type === 'extends' || edge.type === 'implements');
  const links = new Set();
  const walk = (direction) => {
    const queue = [rootId];
    const seen = new Set(queue);
    while (queue.length) {
      const id = queue.shift();
      heritage.filter((edge) => (direction === 'up' ? edge.from : edge.to) === id).forEach((edge) => {
        links.add(`${edge.from}>${edge.to}`);
        const other = direction === 'up' ? edge.to : edge.from;
        if (!seen.has(other)) { seen.add(other); queue.push(other); }
      });
    }
  };
  walk('up');
  walk('down');
  return links.size;
}

module.exports = { INVENTORY, SHOW_LIMIT, usedByOf, entitiesOfKind, formatCount, mostUsedOfKind, openPage, openItem, heritageLinkCount };
