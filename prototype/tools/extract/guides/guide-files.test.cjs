#!/usr/bin/env node
/*
 * Proves the image copier and the guide writer (files on disk in a scratch folder).
 * Run: npm test (node --test), or node --test <this file>
 */
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createImageCopier } = require('./guide-images.cjs');
const { writeGuides } = require('./write-guides.cjs');

let scratchFolder;
let roots;
let dataDir;

beforeEach(() => {
  scratchFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-guide-files-'));
  fs.mkdirSync(path.join(scratchFolder, 'lib', 'docs'), { recursive: true });
  fs.writeFileSync(path.join(scratchFolder, 'lib', 'docs', 'Up Grade.png'), 'png bytes');
  fs.writeFileSync(path.join(scratchFolder, 'lib', 'docs', 'note.txt'), 'text');
  fs.writeFileSync(path.join(scratchFolder, 'outside.png'), 'outside');
  roots = { libraryRoot: path.join(scratchFolder, 'lib'), configDir: path.join(scratchFolder, 'lib') };
  dataDir = path.join(scratchFolder, 'data');
});
afterEach(() => fs.rmSync(scratchFolder, { recursive: true, force: true }));

test('a png is copied with a 10 hex hash in its name', () => {
  const url = createImageCopier({ roots, dataDir })('docs/Up Grade.png');
  assert.match(url, /^data\/guide-files\/up-grade\.[0-9a-f]{10}\.png$/);
  assert.strictEqual(fs.readFileSync(path.join(dataDir, 'guide-files', path.basename(url)), 'utf8'), 'png bytes');
});

test('a non-image, a missing file and a path outside the root give null', () => {
  const copyImage = createImageCopier({ roots, dataDir });
  assert.strictEqual(copyImage('docs/note.txt'), null);
  assert.strictEqual(copyImage('docs/missing.png'), null);
  assert.strictEqual(copyImage('../outside.png'), null);
  assert.strictEqual(fs.existsSync(path.join(dataDir, 'guide-files')), false);
});

test('a null dataDir writes nothing but returns the URL', () => {
  const url = createImageCopier({ roots, dataDir: null })('docs/Up Grade.png');
  assert.match(url, /^data\/guide-files\/up-grade\.[0-9a-f]{10}\.png$/);
  assert.strictEqual(fs.existsSync(dataDir), false);
});

const guideOf = (slug) => ({ slug, file: `${slug}.md`, title: slug, group: ['Docs'], summary: 's', toc: [], html: `<p>${slug}</p>` });

test('writeGuides writes guides.json with html, an index with none, and one script per page', () => {
  const log = console.log;
  console.log = () => {};
  try { writeGuides(dataDir, [guideOf('readme'), guideOf('docs/deep/page')]); } finally { console.log = log; }
  const full = JSON.parse(fs.readFileSync(path.join(dataDir, 'guides.json'), 'utf8'));
  assert.strictEqual(full.guides[0].html, '<p>readme</p>');
  const index = fs.readFileSync(path.join(dataDir, 'guides.js'), 'utf8');
  assert.ok(index.startsWith('window.NEO_GUIDES = '));
  assert.ok(!index.includes('"html"'));
  assert.strictEqual(JSON.parse(index.slice('window.NEO_GUIDES = '.length).replace(/;\s*$/, '')).count, 2);
  const page = fs.readFileSync(path.join(dataDir, 'guides', 'docs', 'deep', 'page.js'), 'utf8');
  assert.ok(page.includes('window.NEO_GUIDE_PAGES["docs/deep/page"] = {"html":"<p>docs/deep/page</p>"}'));
  assert.ok(fs.existsSync(path.join(dataDir, 'guides', 'readme.js')));
});

test('writeGuides with an empty list removes everything', () => {
  const log = console.log;
  console.log = () => {};
  try { writeGuides(dataDir, [guideOf('readme')]); } finally { console.log = log; }
  writeGuides(dataDir, []);
  assert.deepStrictEqual(fs.readdirSync(dataDir), []);
});
