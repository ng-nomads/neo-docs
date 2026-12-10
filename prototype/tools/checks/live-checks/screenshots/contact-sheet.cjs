#!/usr/bin/env node
/**
 * Contact sheet of the live stage for a mix of components (atoms, molecules, organisms, a dialog,
 * one "nothing to show" card and one error card). Each tile is the overview stage in the shell:
 * the real component, its notes and the arrows. Saves shots/real-sweep-grid.png.
 * Usage: node prototype/tools/checks/live-checks/screenshots/contact-sheet.cjs [id ...]
 */
const path = require('path');
const { chromium, BASE, SHOTS, waitForLive } = require('../live-browser.cjs');
const { PREFIX } = require('../library-names.cjs');

const DEFAULT_IDS = [
  `${PREFIX}-button`, `${PREFIX}-checkbox`, `${PREFIX}-slide-toggle`, `${PREFIX}-select-input`, `${PREFIX}-date-picker`, `${PREFIX}-card`,
  `${PREFIX}-banner`, `${PREFIX}-expansion-panel`, `${PREFIX}-top-bar`, `${PREFIX}-navigation-confirmation-dialog`, `${PREFIX}-list`, `${PREFIX}-alert-dialog`,
];

async function tileOf(page, id) {
  await page.goto(`${BASE}?sheet=${id}#/${id}/overview`);
  await waitForLive(page).catch(() => {});
  await page.waitForTimeout(500);
  const status = await page.getAttribute('.stage', 'data-live-status');
  const image = await page.locator('.stage').screenshot();
  return { id, status, src: `data:image/png;base64,${image.toString('base64')}` };
}

function sheetHtml(tiles) {
  const cells = tiles.map((tile) => `<figure><img src="${tile.src}"><figcaption><b>${tile.id}</b> · ${tile.status || 'no status'}</figcaption></figure>`);
  return `<!doctype html><style>
    body { margin: 0; padding: 16px; background: #eef1f5; font: 13px Roboto, sans-serif; }
    main { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    figure { margin: 0; background: #fff; border-radius: 10px; overflow: hidden; border: 1px solid #d5dbe3; }
    img { display: block; width: 100%; } figcaption { padding: 6px 10px; color: #333; }
  </style><main>${cells.join('')}</main>`;
}

(async () => {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_IDS;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const tiles = [];
  for (const id of ids) {
    tiles.push(await tileOf(page, id));
    console.log(id, tiles[tiles.length - 1].status);
  }
  const sheet = await browser.newPage({ viewport: { width: 1800, height: 900 } });
  await sheet.setContent(sheetHtml(tiles));
  await sheet.screenshot({ path: path.join(SHOTS, 'real-sweep-grid.png'), fullPage: true });
  await browser.close();
})();
