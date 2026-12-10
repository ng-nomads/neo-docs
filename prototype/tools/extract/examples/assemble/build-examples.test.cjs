#!/usr/bin/env node
/*
 * Proves samples from examples, the variant axes and the lint warnings, on a fixture component.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { loadAngularCompiler } = require('../resolve/load-angular-compiler.cjs');
const { buildSelectorIndex } = require('../resolve/selector-index.cjs');
const { seedSample, rootComponentOf } = require('./seed-samples.cjs');
const { chooseVariants } = require('./choose-variants.cjs');
const { lintExamples, rootSignature } = require('./lint-examples.cjs');

const { readTrial, skipWithoutTrial } = require('../../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;
const repoRoot = readTrial().libraryRoot;
const { compiler } = loadAngularCompiler(repoRoot);
const input = (name, widget, extra = {}) => ({ name, widget, ...extra });
const FIELD = {
  id: 'x-field', className: 'FieldComponent', exportName: 'FieldComponent', selector: 'x-field', kind: 'component', isPublic: true,
  inputs: [
    input('label', 'text'),
    input('required', 'switch'),
    input('mode', 'select', { options: ['READ_ONLY', 'WRITE_ONLY', 'READ_WRITE', 'PROTECTED', 'PRIVATE'], enumName: 'Mode' }),
    input('size', 'segmented', { options: ['s', 'm', 'l'] }),
    input('appearance', 'segmented', { options: ['fill', 'outline'] }),
    input('items', 'json'),
  ],
  anatomy: { sections: [{ title: 'Style', inputs: ['appearance'] }], docArgs: [] },
};
const index = buildSelectorIndex(compiler, { entries: [FIELD], packageName: 'fixture-lib' });
const entriesById = new Map([[FIELD.id, FIELD]]);
const parse = (html) => compiler.parseTemplate(html, 'x.html', { preserveWhitespaces: false }).nodes;


test('sample: static attributes, bound literals, members, enum members and json data', () => {
  const html = '<x-field label="Email" required [size]="\'l\'" [mode]="mode" [items]="users" [appearance]="look()" />';
  const members = new Map([['mode', { enumRef: 'Mode', key: 'READ_WRITE' }], ['users', [{ id: 1 }]]]);
  const sample = seedSample(compiler, index, parse(html), entriesById, members);
  assert.deepStrictEqual(sample.values, { label: 'Email', required: true, size: 'l', mode: 'READ_WRITE', items: [{ id: 1 }] });
  assert.deepStrictEqual(sample.skipped, ['appearance']);
});

test('sample: only a template with exactly one root library component', () => {
  assert.strictEqual(seedSample(compiler, index, parse('<x-field /><x-field />'), entriesById, new Map()), null);
  assert.strictEqual(seedSample(compiler, index, parse('<div><x-field /></div>'), entriesById, new Map()), null);
  assert.ok(seedSample(compiler, index, parse('\n  <x-field label="A" />\n'), entriesById, new Map()));
});

test('variants: unions with up to 4 options first (section order, then declaration order), then booleans', () => {
  const variants = chooseVariants(FIELD, undefined, assert.fail);
  assert.deepStrictEqual(variants.axes.map((axis) => axis.input), ['appearance', 'size']);
  assert.strictEqual(variants.cells, 6);
});

test('variants: front-matter wins, may name a wide union; the grid is capped at 24 cells', () => {
  const warnings = [];
  const variants = chooseVariants(FIELD, ['mode', 'size', 'label'], (message) => warnings.push(message));
  assert.deepStrictEqual(variants.axes.map((axis) => axis.input), ['mode', 'size']);
  assert.strictEqual(variants.source, 'front-matter');
  assert.match(warnings[0], /"label" is not a union/);
  const wide = { ...FIELD, inputs: [...FIELD.inputs, input('tone', 'select', { options: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })] };
  const capped = chooseVariants(wide, ['mode', 'tone'], (message) => warnings.push(message));
  assert.deepStrictEqual([capped.cells, capped.axes[1].values.length, capped.cut], [20, 4, { input: 'tone', shown: 4, total: 7 }]);
  assert.strictEqual(warnings.length, 1);
});

/** A lint input record from an html block. */
function record(title, html, description = 'Text.') {
  const root = rootComponentOf(compiler, index, parse(html));
  return { id: title, title, description, file: 'x.examples.md', line: 1, ownerEntryId: FIELD.id, root: root && { entryId: root.entryId, signature: rootSignature(root.element, html) } };
}

test('lint: one flipped boolean or union input, compared with the defaults or another example', () => {
  const warnings = lintExamples([
    record('Base', '<x-field label="A" />'),
    record('Outline', '<x-field label="A" appearance="outline" />'),
    record('Required', '<x-field [required]="true" />'),
    record('Other label', '<x-field label="B" />'),
    record('With content', '<x-field label="A" appearance="outline"><b>x</b></x-field>'),
  ], entriesById);
  assert.deepStrictEqual(warnings.map((warning) => warning.message), [
    'example "Outline" only changes appearance compared with "Base"; the variant grid covers it',
    'example "Required" only changes required compared with the defaults; the variant grid covers it',
  ]);
});

test('lint: no description, and more than 6 examples for one component', () => {
  const list = Array.from({ length: 7 }, (unused, at) => record(`E${at}`, `<x-field label="${at}" />`, at === 0 ? '' : 'Text.'));
  const messages = lintExamples(list, entriesById).map((warning) => warning.message);
  assert.ok(messages.includes('example "E0" has no description'));
  assert.ok(messages.some((message) => /FieldComponent has 7 examples; keep at most 6/.test(message)));
});
