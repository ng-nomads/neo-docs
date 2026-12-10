/**
 * Self-hosts the remote stylesheets of the shell page (`<link rel="stylesheet" href="https://…">`,
 * for example the Google Fonts of the shell UI). Each stylesheet and each file it names (url(...))
 * is downloaded once into the font cache, the files are written as hashed assets, and the CSS
 * points at them. So the built site makes no call to another host.
 */
const path = require('path');
const { readStylesheet, readFontFile } = require('../../../../preview/tools/fonts/font-download.cjs');
const { writeHashed } = require('./hashed-file.cjs');

const URL_IN_CSS = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

/** The CSS of one remote stylesheet, with every url() pointing at a local hashed file. */
async function localStylesheet(href, { outDir, cacheDir }) {
  const sheet = await readStylesheet(href, cacheDir);
  const urls = [...new Set([...sheet.text.matchAll(URL_IN_CSS)].map((match) => match[2]).filter((url) => !url.startsWith('data:')))];
  const local = new Map();
  for (const url of urls) {
    const bytes = await readFontFile(url, sheet.base, cacheDir);
    const name = path.basename(new URL(url, sheet.base).pathname) || 'font.woff2';
    local.set(url, writeHashed(outDir, 'assets/fonts', name, bytes));
  }
  return sheet.text.replace(URL_IN_CSS, (whole, quote, url) => (local.has(url) ? `url(${path.posix.relative('assets', local.get(url))})` : whole));
}

/** All remote stylesheets as one hashed CSS file. Returns its path, or null when there are none. */
async function selfHostShellFonts(hrefs, options) {
  if (!hrefs.length) return null;
  const parts = [];
  for (const href of hrefs) parts.push(await localStylesheet(href, options));
  return writeHashed(options.outDir, 'assets', 'fonts.css', parts.join('\n'));
}

module.exports = { selfHostShellFonts };
