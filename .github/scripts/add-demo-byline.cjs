#!/usr/bin/env node
/**
 * Adds "by Ngnomads" under the site name in the header of the built demo page.
 * Only the public demo gets it, not the sites that neo-docs builds for other libraries.
 * Usage: node add-demo-byline.cjs <index.html>
 */
const fs = require('fs');

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: add-demo-byline.cjs <index.html>');
const html = fs.readFileSync(file, 'utf8');

const BRAND = /<a class="brand"[\s\S]*?<\/a>/;
if (!BRAND.test(html) || !html.includes('</head>')) throw new Error(`No brand link or no </head> in ${file}.`);

// The font is a subset of Dancing Script (SIL OFL 1.1) with the letters of the byline. The landing page has the file.
const style = `<style>
@font-face { font-family: 'Byline Script'; src: url('/assets/byline.woff2') format('woff2'); font-weight: 700; font-display: swap; }
.site-name { display: flex; flex-direction: column; align-items: flex-start; flex: none; }
.byline { font: 700 16px/24px 'Byline Script', cursive; color: var(--primary, #0f766e); text-decoration: none; white-space: nowrap; margin: -6px 0 0 34px; }
.byline:hover { text-decoration: underline; text-underline-offset: 3px; }
</style>
`;
const byline = '<a class="byline" href="https://ngnomads.dev/">by Ngnomads</a>';
fs.writeFileSync(file, html
  .replace(BRAND, (brand) => `<div class="site-name">${brand}${byline}</div>`)
  .replace('</head>', () => `${style}</head>`));
