#!/usr/bin/env node
/*
 * Proves that the Bundle page is off by default: with `analyze.enabled` not true, dev writes no
 * bundle data and no meta tag (and removes old files), and the build runs no analysis. On: dev
 * shows the last analysis, the build writes data/bundle.js and data/bundle.json.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { devBundleHead, addBuildBundle } = require('./bundle-data.cjs');
const { readAnalyzeConfig } = require('../config/analyze-config.cjs');

const FIXTURE = path.join(__dirname, '../fixtures');
const STATS = path.join(FIXTURE, 'browser-stats.json');

/** A temporary installed project with a config; `analyze` is the config block. */
function makeProject(analyze) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-bundle-data-'));
  const file = path.join(folder, 'neo-docs.config.json');
  const raw = { workspace: { root: FIXTURE }, ...(analyze ? { analyze } : {}) };
  fs.writeFileSync(file, JSON.stringify(raw));
  const dataDir = path.join(folder, 'data');
  fs.mkdirSync(dataDir);
  return { folder, dataDir, config: { file, data: path.join(dataDir, 'library.json'), analyze: readAnalyzeConfig(raw, file) } };
}

/** Runs a test body in installed mode (the work folder is in the temporary project). */
async function inProject(analyze, body) {
  const before = process.env.NEO_DOCS_INSTALLED;
  process.env.NEO_DOCS_INSTALLED = '1';
  const project = makeProject(analyze);
  try { await body(project); } finally {
    if (before === undefined) delete process.env.NEO_DOCS_INSTALLED; else process.env.NEO_DOCS_INSTALLED = before;
    fs.rmSync(project.folder, { recursive: true, force: true });
  }
}

const analysisFile = (folder) => path.join(folder, '.neo-docs/analyze/nn-shop/analyze.json');
const dataFiles = (dataDir) => fs.readdirSync(dataDir).sort();

test('off (no key): dev has no meta tag and removes old bundle files, even with an analysis', () => inProject(null, async ({ folder, dataDir, config }) => {
  fs.mkdirSync(path.dirname(analysisFile(folder)), { recursive: true });
  fs.writeFileSync(analysisFile(folder), '{"chunks":[]}\n');
  fs.writeFileSync(path.join(dataDir, 'bundle.js'), 'old');
  assert.strictEqual(devBundleHead(config), '');
  assert.deepStrictEqual(dataFiles(dataDir), []);
}));

test('off (enabled false): the build runs no analysis and writes nothing', () => inProject({ enabled: false, statsFile: STATS }, async ({ folder, dataDir, config }) => {
  assert.strictEqual(await addBuildBundle(config, dataDir), false);
  assert.deepStrictEqual(dataFiles(dataDir), []);
  assert.ok(!fs.existsSync(analysisFile(folder)));
}));

test('on: dev shows the last analysis; with none it has no meta tag', () => inProject({ enabled: true }, async ({ folder, dataDir, config }) => {
  assert.strictEqual(devBundleHead(config), '');
  fs.mkdirSync(path.dirname(analysisFile(folder)), { recursive: true });
  fs.writeFileSync(analysisFile(folder), '{"chunks":[]}\n');
  assert.strictEqual(devBundleHead(config), '\n<meta name="neo-data-bundle" content="data/bundle.js">');
  assert.strictEqual(fs.readFileSync(path.join(dataDir, 'bundle.js'), 'utf8'), 'window.NEO_BUNDLE = {"chunks":[]};\n');
}));

test('on: the build runs the analysis and writes data/bundle.js and data/bundle.json', () => inProject({ enabled: true, statsFile: STATS }, async ({ folder, dataDir, config }) => {
  assert.strictEqual(await addBuildBundle(config, dataDir), true);
  assert.deepStrictEqual(dataFiles(dataDir), ['bundle.js', 'bundle.json']);
  const json = JSON.parse(fs.readFileSync(path.join(dataDir, 'bundle.json'), 'utf8'));
  assert.strictEqual(json.project, 'nn-shop');
  assert.ok(fs.existsSync(analysisFile(folder)));
}));
