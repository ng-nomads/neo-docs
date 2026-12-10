#!/usr/bin/env node
/*
 * Proves the loop guard of format on save: the watcher event of our own write is skipped (also
 * when it comes twice), and the next real edit is handled.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { createWriteGuard } = require('./write-guard.cjs');
const { formatChangedFiles } = require('./format-on-save.cjs');

test('the guard knows its own write until the content changes', () => {
  const guard = createWriteGuard();
  assert.strictEqual(guard.isOwnWrite('/a.ts', 'x'), false, 'no write yet');
  guard.remember('/a.ts', 'formatted');
  assert.strictEqual(guard.isOwnWrite('/a.ts', 'formatted'), true);
  assert.strictEqual(guard.isOwnWrite('/a.ts', 'formatted'), true, 'a second event of the same write');
  assert.strictEqual(guard.isOwnWrite('/a.ts', 'edited'), false, 'a real edit');
  assert.strictEqual(guard.size(), 0);
});

test('format on save writes once and does not start itself again', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-format-'));
  const file = path.join(folder, 'src', 'a.ts');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, 'const  a  =  1');
  let formatCalls = 0;
  const context = {
    config: { sourceDir: path.join(folder, 'src'), quality: { format: { isOnSave: true } } },
    libraryRoot: folder, guard: createWriteGuard(), log: () => {}, onStatus: () => {},
    worker: { format: async (name, text) => { formatCalls += 1; return { text: `${text.replace(/\s+/g, ' ')};\n`, steps: ['prettier'] }; } },
  };
  const first = await formatChangedFiles(context, [file]);
  assert.deepStrictEqual(first, [file], 'the saved file is linted and tested');
  assert.strictEqual(fs.readFileSync(file, 'utf8'), 'const a = 1;\n');
  const second = await formatChangedFiles(context, [file]);
  assert.deepStrictEqual(second, [], 'the event of our own write is dropped');
  assert.strictEqual(formatCalls, 1, 'format ran once');
  assert.strictEqual(context.formatWrites, 1, 'one write');
  fs.rmSync(folder, { recursive: true, force: true });
});
