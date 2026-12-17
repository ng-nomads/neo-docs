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
.site-name { --mark: 44px; display: flex; flex-direction: column; align-items: flex-start; flex: none; }
/* Blue, not the theme colour: the same hover as on the other ng-nomads sites. */
.site-name { --byline-hover: light-dark(#0062c4, #a8c7ff); }
.site-name .brand { margin-left: 0; align-items: flex-start; height: var(--mark); min-height: 0; }
.site-name .brand-mark { width: var(--mark); height: var(--mark); }
.site-name .brand-name { font-size: 20px; line-height: 25px; }
.site-name .brand:hover { color: var(--byline-hover); }
.byline { position: relative; margin: -19px 0 0 55px; font: 700 15px/19px 'Byline Script', cursive; letter-spacing: 0.09em; color: var(--ink); text-decoration: none; white-space: nowrap; }
.byline:hover { color: var(--byline-hover); }
</style>
`;
const byline = '<a class="byline" href="https://ngnomads.dev/">by Ngnomads</a>';
fs.writeFileSync(file, html
  .replace(BRAND, (brand) => `<div class="site-name">${brand}${byline}</div>`)
  .replace('</head>', () => `${style}</head>`));
