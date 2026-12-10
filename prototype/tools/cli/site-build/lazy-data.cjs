/**
 * Data files that the shell loads only when it needs them (no <script> tag in index.html).
 * Today: the library inventory (data/inventory.js, extract/inventory/write-inventory.cjs).
 *
 * In the static build each one becomes a hashed file in assets/, and index.html names it in a meta
 * tag, because the shell cannot guess the hash:
 *   <meta name="neo-data-inventory" content="assets/inventory.<hash>.js">
 * In dev there is no meta tag: the shell falls back to `data/inventory.js`.
 */
const fs = require('fs');
const path = require('path');
const { writeHashed } = require('./hashed-file.cjs');
const { INVENTORY_FILES } = require('../../extract/inventory/write-inventory.cjs');

/** The lazy data files: the file in the data folder and the meta name that gives its URL. */
const LAZY_DATA = [{ file: INVENTORY_FILES.script, meta: INVENTORY_FILES.meta }];

/** `<meta name content>`, with the URL escaped for an attribute. */
function metaTag(name, url) {
  return `<meta name="${name}" content="${url.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`;
}

/**
 * Writes each lazy data file that exists as a hashed asset, and puts its meta tag before </head>.
 * @param html     the built index.html text
 * @param options  { dataDir, outDir }
 * @returns {{ html, written }} the new html and the written files (relative to outDir)
 */
function addLazyData(html, { dataDir, outDir }) {
  const written = [];
  const tags = [];
  for (const { file, meta } of LAZY_DATA) {
    const source = path.join(dataDir, file);
    if (!fs.existsSync(source)) continue;
    const hashed = writeHashed(outDir, 'assets', file, fs.readFileSync(source));
    written.push(hashed);
    tags.push(metaTag(meta, hashed));
  }
  if (!tags.length) return { html, written };
  return { html: html.replace('</head>', `${tags.join('\n')}\n</head>`), written };
}

/** The data folder files that only the shell reads (the build removes them after hashing). */
const lazyDataFiles = () => LAZY_DATA.map((entry) => entry.file);

module.exports = { addLazyData, lazyDataFiles, LAZY_DATA };
