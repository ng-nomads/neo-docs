#!/usr/bin/env node
/*
 * Proves the `@anatomy` tag parser, the control and widget choice, the docs file rules and the samples.
 * Run: npm test (node --test), or node --test <this file>
 * It reads fixtures/tagged-text-input.ts with the TypeScript of the library repo (read-only).
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { extractLibrary } = require('../extract-library.cjs');
const { normalizeSidecar, findSidecarFiles } = require('./read-sidecars.cjs');
const { parseAnatomyText } = require('./read-anatomy-tag.cjs');

const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;
const repoRoot = readTrial().libraryRoot;
const fixtures = path.join(__dirname, '../fixtures');
const packageJson = { name: 'fixture-lib', version: '0.0.0' };

function run(sidecarJson, docsConfig = {}) {
  const sidecars = new Map();
  if (sidecarJson) sidecars.set(sidecarJson.component, normalizeSidecar(sidecarJson));
  const { entries, gaps } = extractLibrary({ repoRoot, libraryDir: fixtures, packageJson, sidecars, docsConfig });
  return { entry: entries.find((entry) => entry.className === 'TaggedTextInputComponent'), gaps };
}

const titles = (anatomy) => anatomy.sections.map((section) => section.title);
const inputsOf = (anatomy, title) => anatomy.sections.find((section) => section.title === title).inputs;

test('tag text: title and order option', () => {
  assert.deepStrictEqual(parseAnatomyText(' Name  the field | order=2 '), { title: 'Name the field', order: 2, problems: [] });
  assert.strictEqual(parseAnatomyText('A | order=x').problems.length, 1);
  assert.strictEqual(parseAnatomyText('   '), null);
});

test('tags: sections in first-appearance order, order=1 moves a section, inherited tag kept', () => {
  const { entry } = run(null);
  assert.strictEqual(entry.anatomy.source, 'tags');
  assert.deepStrictEqual(titles(entry.anatomy), ['Guide the entry', 'Pause editing', 'Name the field', 'Pick a field style', 'Offer help', 'Add icons']);
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Pause editing'), ['disabled']);
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Name the field'), ['label', 'required']);
});

test('tags work on signal input, required, model, decorator, setter and metadata inputs', () => {
  const { entry } = run(null);
  const apis = Object.fromEntries(entry.inputs.map((input) => [input.name, input.api]));
  assert.deepStrictEqual([apis.label, apis.required, apis.disabled, apis.help, apis.startIcon], ['signal', 'signal', 'decorator', 'decorator', 'metadata']);
  assert.strictEqual(entry.inputs.find((input) => input.name === 'value').kind, 'model');
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Add icons'), ['startIcon']);
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Offer help'), ['help']);
});

test('the control comes from the type', () => {
  const { entry } = run(null);
  const widget = (name) => entry.inputs.find((input) => input.name === name).widget;
  assert.deepStrictEqual(['required', 'label', 'appearance', 'mode', 'errorStateMatcher'].map(widget), ['switch', 'text', 'segmented', 'select', 'none']);
});

test('a tagged input that cannot be edited makes a gap and is left out; a bad option makes a gap', () => {
  const { entry, gaps } = run(null);
  assert.ok(gaps.some((gap) => gap.includes('errorStateMatcher') && gap.includes('cannot be edited')));
  assert.ok(gaps.some((gap) => gap.includes('help') && gap.includes('order=bad')));
  assert.ok(!inputsOf(entry.anatomy, 'Pick a field style').includes('errorStateMatcher'));
});

test('sidecar: tags win, doc-only reserve args are added, part and side come from sections', () => {
  const { entry, gaps } = run({
    component: 'TaggedTextInputComponent',
    sections: { 'Add icons': { part: 'icons', side: 'right', note: 'Optional' } },
    slots: [{ name: 'startIcon', part: '.start', reservable: true, size: 24 }],
    anatomy: { 'Add icons': ['reserveStartIconSpace', 'label'] },
  });
  assert.strictEqual(entry.anatomy.source, 'tags');
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Add icons'), ['startIcon', 'reserveStartIconSpace']);
  assert.deepStrictEqual(inputsOf(entry.anatomy, 'Name the field'), ['label', 'required']);
  const section = entry.anatomy.sections.find((candidate) => candidate.title === 'Add icons');
  assert.deepStrictEqual([section.part, section.side, section.note], ['icons', 'right', 'Optional']);
  assert.deepStrictEqual(entry.anatomy.slots, [{ name: 'startIcon', part: '.start', reservable: true, size: 24, reserveArg: 'reserveStartIconSpace' }]);
  assert.strictEqual(entry.anatomy.docArgs[0].defaultValue, false);
  assert.ok(gaps.some((gap) => gap.includes('ignored because @anatomy tags win')));
});

test('samples: named sets, required inputs get type defaults from the config', () => {
  const { entry, gaps } = run({ component: 'TaggedTextInputComponent', samples: { Default: { label: 'Email' }, Bad: { nope: 1, appearance: 'x' } } }, { samples: { boolean: true } });
  assert.deepStrictEqual(Object.keys(entry.anatomy.samples), ['Default', 'Bad']);
  assert.deepStrictEqual(entry.anatomy.samples.Default, { label: 'Email', required: true });
  assert.strictEqual(gaps.filter((gap) => gap.includes('sample "Bad"')).length, 2);
});

test('docs file only: the anatomy map gives the sections when there are no tags', () => {
  const { sections } = require('./build-sections.cjs').buildSections({
    className: 'X', inputs: [{ name: 'a', widget: 'text' }, { name: 'b', widget: 'switch' }], docArgNames: new Set(),
    known: new Map([['a', { name: 'a', widget: 'text' }], ['b', { name: 'b', widget: 'switch' }]]), gaps: [],
    sidecar: normalizeSidecar({ component: 'X', anatomy: { 'Do b': ['b'], 'Do a': ['a', 'missing'] } }),
  });
  assert.deepStrictEqual(sections.map((section) => section.title), ['Do b', 'Do a']);
});

test('auto: at most 6 inputs, required first, functions skipped', () => {
  const { buildAnatomy } = require('./build-anatomy.cjs');
  const inputs = Array.from({ length: 9 }, (_, index) => ({ name: `n${index}`, control: 'text', type: 'string', required: index === 8 }));
  inputs.push({ name: 'fn', control: 'none', type: 'Function', required: false });
  const anatomy = buildAnatomy({ className: 'X', inputs, sidecar: undefined, config: {}, gaps: [] });
  const shown = anatomy.sections.flatMap((section) => section.inputs);
  assert.strictEqual(anatomy.source, 'auto');
  assert.strictEqual(shown.length, 6);
  assert.ok(shown.includes('n8') && !shown.includes('fn'));
});

test('sidecar path pattern finds files in nested folders', () => {
  const found = findSidecarFiles(path.join(__dirname, '../../../../trial'), 'docs/**/*.docs.json');
  assert.ok(found.length >= 1 && found.every((file) => file.endsWith('.docs.json')));
});
