#!/usr/bin/env node
/** Adds the search tags and the social preview tags to the head of the built demo page. Usage: node add-demo-head.cjs <index.html> <canonical url> */
const fs = require('fs');

const [file, canonical] = process.argv.slice(2);
if (!file || !canonical) throw new Error('Usage: add-demo-head.cjs <index.html> <canonical url>');
const html = fs.readFileSync(file, 'utf8');
if (!html.includes('</head>')) throw new Error(`No </head> in ${file}.`);

const title = 'neo-docs live demo – docs for an Angular component library';
const description = 'A live docs site made by neo-docs: API tables, examples, a playground and an anatomy view of each component.';
// The demo uses the social card of the landing page, at the root of the same host.
const image = new URL('/assets/social-card.png', canonical).href;

const tags = `<meta name="robots" content="index,follow">
<link rel="canonical" href="${canonical}">
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="neo-docs">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="neo-docs: docs for Angular libraries">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
`;
fs.writeFileSync(file, html.replace('</head>', () => `${tags}</head>`));
