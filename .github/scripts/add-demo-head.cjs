#!/usr/bin/env node
/** Adds a canonical link and a robots meta tag to the head of the built demo page. Usage: node add-demo-head.cjs <index.html> <canonical url> */
const fs = require('fs');

const [file, canonical] = process.argv.slice(2);
if (!file || !canonical) throw new Error('Usage: add-demo-head.cjs <index.html> <canonical url>');
const html = fs.readFileSync(file, 'utf8');
if (!html.includes('</head>')) throw new Error(`No </head> in ${file}.`);
const tags = `<meta name="robots" content="index,follow">\n<link rel="canonical" href="${canonical}">\n`;
fs.writeFileSync(file, html.replace('</head>', () => `${tags}</head>`));
