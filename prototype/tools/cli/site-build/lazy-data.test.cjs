#!/usr/bin/env node
/*
 * Proves the lazy data files of the static build: the inventory becomes a hashed asset and a meta
 * tag names it; with no inventory file the page does not change.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { addLazyData, lazyDataFiles } = require('./lazy-data.cjs');

const PAGE = '<html><head><title>x</title></head><body></body></html>';

function makeFolders() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-lazy-data-'));
  const dataDir = path.join(root, 'data');
  const outDir = path.join(root, 'out');
  fs.mkdirSync(dataDir);
  fs.mkdirSync(outDir);
  return { root, dataDir, outDir };
}

test('the inventory becomes assets/inventory.<hash>.js, named in a meta tag in the head', () => {
  const { root, dataDir, outDir } = makeFolders();
  try {
    fs.writeFileSync(path.join(dataDir, 'inventory.js'), 'window.NEO_INVENTORY = {};\n');
    const { html, written } = addLazyData(PAGE, { dataDir, outDir });
    assert.strictEqual(written.length, 1);
    assert.match(written[0], /^assets\/inventory\.[0-9a-f]{10}\.js$/);
    assert.ok(html.includes(`<meta name="neo-data-inventory" content="${written[0]}">\n</head>`));
    assert.strictEqual(fs.readFileSync(path.join(outDir, written[0]), 'utf8'), 'window.NEO_INVENTORY = {};\n');
    assert.ok(!html.includes('<script src="assets/inventory'), 'no script tag: the shell loads it when it needs it');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('no inventory file: the page is the same and nothing is written', () => {
  const { root, dataDir, outDir } = makeFolders();
  try {
    assert.deepStrictEqual(addLazyData(PAGE, { dataDir, outDir }), { html: PAGE, written: [] });
    assert.deepStrictEqual(lazyDataFiles(), ['inventory.js', 'bundle.js']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
