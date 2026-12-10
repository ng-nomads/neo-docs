/*
 * Writes the inventory next to library.json:
 *   data/inventory.json  for tools (and the AI access);
 *   data/inventory.js    for the shell: `window.NEO_INVENTORY = {...}`. The shell loads it only when
 *                        it needs it (the dashboard, the relations of a page), so the first page
 *                        load does not grow. It is not a <script> in index.html.
 * The script URL: dev serves `data/inventory.js`. The static build hashes it into assets/ and names
 * it in `<meta name="neo-data-inventory" content="assets/inventory.<hash>.js">` (site-build/lazy-data.cjs).
 * The shell reads that meta and falls back to `data/inventory.js`.
 */
const fs = require('fs');
const path = require('path');

const INVENTORY_FILES = {
  json: 'inventory.json',
  script: 'inventory.js',
  global: 'NEO_INVENTORY',
  meta: 'neo-data-inventory',
};

function writeInventory(outputDir, inventory) {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, INVENTORY_FILES.json), JSON.stringify(inventory, null, 1));
  fs.writeFileSync(path.join(outputDir, INVENTORY_FILES.script), `window.${INVENTORY_FILES.global} = ${JSON.stringify(inventory)};\n`);
  const kinds = Object.entries(inventory.stats.byKind).map(([kind, count]) => `${kind} ${count.total}`).join(', ');
  console.log(`inventory: ${inventory.entities.length} entities (${kinds}), ${inventory.edges.length} edges, ${inventory.externals.length} external nodes`);
}

module.exports = { writeInventory, INVENTORY_FILES };
