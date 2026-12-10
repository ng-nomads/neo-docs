#!/usr/bin/env node
/*
 * Proves the examples markdown syntax: titles, descriptions, ts and json blocks, mocks, shared blocks,
 * front-matter, file references, and the errors with their md lines.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test, after } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readExampleFile } = require('./read-example-file.cjs');
const { parseFenceInfo } = require('./read-blocks.cjs');

const { readTrial, skipWithoutTrial } = require('../../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;
const repoRoot = readTrial().libraryRoot;
const { parse } = require(path.join(repoRoot, 'node_modules/yaml'));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-example-file-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
fs.writeFileSync(path.join(folder, 'users.json'), '[{ "id": 1 }]');

function read(text) {
  const filePath = path.join(folder, 'x.examples.md');
  fs.writeFileSync(filePath, text);
  return readExampleFile(filePath, 'x.examples.md', parse);
}
const FENCE = '```';

test('fence info: language, flags and attributes with quotes', () => {
  assert.deepStrictEqual(parseFenceInfo('json mock="GET /api/users" delay=600'), { lang: 'json', flags: [], attrs: { mock: 'GET /api/users', delay: '600' } });
  assert.deepStrictEqual(parseFenceInfo('ts example file="./x.example.ts"'), { lang: 'ts', flags: ['example'], attrs: { file: './x.example.ts' } });
});

test('title = nearest heading, description = prose before the block, ts block pairs with html', () => {
  const doc = read(['---', 'component: TextInputComponent', 'variants: [appearance, mode]', '---', '# Text input', '', '## Required with an error', 'Use `required` when', 'the value is needed.', '',
    `${FENCE}html example`, '<acme-text-input required />', FENCE, `${FENCE}ts example`, 'email = 1;', FENCE, '', 'Second prose.', '', `${FENCE}html example`, '<p></p>', FENCE].join('\n'));
  assert.deepStrictEqual(doc.frontMatter, { component: 'TextInputComponent', variants: ['appearance', 'mode'] });
  assert.strictEqual(doc.title, 'Text input');
  const [first, second] = doc.examples;
  assert.deepStrictEqual([first.title, first.description, first.line, first.html.line, first.ts.line], ['Required with an error', 'Use `required` when\nthe value is needed.', 11, 12, 15]);
  assert.deepStrictEqual([second.title, second.description, second.ts], ['Required with an error', 'Second prose.', undefined]);
  assert.deepStrictEqual(doc.problems, []);
});

test('json data blocks, inline and from a file; mocks with delay and status; shared blocks', () => {
  const doc = read([`${FENCE}json mock="GET /api/users" delay=200`, '[]', FENCE, '## List', `${FENCE}html example`, '<p></p>', FENCE,
    `${FENCE}json example name="users" file="./users.json"`, FENCE, `${FENCE}json example name="roles"`, '["a"]', FENCE,
    `${FENCE}json mock="get /api/users" status=500`, '{ "message": "x" }', FENCE].join('\n'));
  const [example] = doc.examples;
  assert.deepStrictEqual(example.data.map((item) => [item.name, item.value]), [['users', [{ id: 1 }]], ['roles', ['a']]]);
  assert.deepStrictEqual(example.mocks.map((item) => [item.method, item.url, item.status, item.body]), [['GET', '/api/users', 500, { message: 'x' }]]);
  assert.deepStrictEqual(doc.shared.mocks.map((item) => [item.method, item.delay, item.body]), [['GET', 200, []]]);
  assert.deepStrictEqual(doc.problems, []);
});

test('escape hatch: a ts example with file= is an example of its own', () => {
  fs.writeFileSync(path.join(folder, 'x.example.ts'), 'export class X {}');
  const doc = read(['## Full file', `${FENCE}ts example file="./x.example.ts"`, FENCE].join('\n'));
  assert.deepStrictEqual([doc.examples[0].kind, doc.examples[0].file, doc.examples[0].title], ['file', './x.example.ts', 'Full file']);
});

test('errors carry the md line: ts with no html, bad JSON, bad mock, no name, missing file, bad YAML', () => {
  const doc = read(['---', 'a: [', '---', '## A', `${FENCE}ts example`, 'x = 1;', FENCE, `${FENCE}html example`, '<p></p>', FENCE,
    `${FENCE}json example name="d"`, '{ bad', FENCE, `${FENCE}json mock="FETCH x"`, FENCE, `${FENCE}json example`, '[]', FENCE,
    `${FENCE}json example name="e" file="./missing.json"`, FENCE].join('\n'));
  const lines = doc.problems.map((problem) => problem.line).sort((first, second) => first - second);
  assert.deepStrictEqual(lines, [2, 5, 11, 14, 16, 19]);
});
