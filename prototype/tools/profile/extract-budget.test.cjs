#!/usr/bin/env node
/*
 * Time budget and reuse proof of the extract (docs/PERFORMANCE.md). It reads the inventory fixture
 * library with the TypeScript and Angular of the library repo (read-only).
 * - a cold extract of the fixture stays inside a generous budget (a slow machine passes; a step that
 *   is 10 times slower fails);
 * - the program loader of the dev extract worker uses the kept program when nothing changed, makes
 *   a new one after a .ts edit, and the data is the same as from a new program in both cases.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { performance } = require('perf_hooks');
const { extractLibrary } = require('../extract/extract-library.cjs');
const { buildInventory } = require('../extract/inventory/build-inventory.cjs');
const { createProgramLoader } = require('../extract/session/program-loader.cjs');
const { readTrial, skipWithoutTrial } = require('../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

/** Generous budgets: about 10 times the time on an Apple M2 Max (cold 0.5 s, kept program 5 ms). */
const BUDGET = { coldMs: 6000, keptMs: 1500 };
const repoRoot = readTrial().libraryRoot;
const FIXTURE = path.join(__dirname, '../extract/inventory/fixture-library');
const packageJson = { name: 'fixture-lib', version: '1.0.0' };

/** Entries and inventory as JSON: the data that the extract writes. */
function extractJson(libraryDir, programLoader = null) {
  const extracted = extractLibrary({ repoRoot, libraryDir, packageJson, entryFile: path.join(libraryDir, 'public-api.ts'), programLoader });
  return JSON.stringify({ entries: extracted.entries, inventory: buildInventory(extracted, packageJson) });
}

function timed(run) {
  const started = performance.now();
  const value = run();
  return { value, ms: performance.now() - started };
}

test('a cold extract of the fixture library stays inside the budget', () => {
  const { ms } = timed(() => extractJson(FIXTURE));
  assert.ok(ms < BUDGET.coldMs, `cold extract took ${Math.round(ms)} ms (budget ${BUDGET.coldMs} ms)`);
});

test('the kept program gives the same data, and a .ts edit makes a new program with the same data as a cold one', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-budget-'));
  try {
    fs.cpSync(FIXTURE, folder, { recursive: true });
    const loader = createProgramLoader();
    const first = extractJson(folder, loader);
    assert.strictEqual(loader.lastLoad(), 'first');
    const kept = timed(() => extractJson(folder, loader));
    assert.strictEqual(loader.lastLoad(), 'same');
    assert.strictEqual(kept.value, first);
    assert.ok(kept.ms < BUDGET.keptMs, `extract with the kept program took ${Math.round(kept.ms)} ms (budget ${BUDGET.keptMs} ms)`);
    const file = path.join(folder, 'models.ts');
    fs.writeFileSync(file, `${fs.readFileSync(file, 'utf8')}\n/** Added by the budget test. */\nexport interface AddedModel { name: string; }\n`);
    const changed = extractJson(folder, loader);
    assert.strictEqual(loader.lastLoad(), 'changed');
    assert.notStrictEqual(changed, first);
    assert.strictEqual(changed, extractJson(folder));
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
