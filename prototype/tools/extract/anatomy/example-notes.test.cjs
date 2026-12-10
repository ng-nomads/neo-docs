#!/usr/bin/env node
/*
 * Proves `anatomy.notes` in the front-matter of an examples file: parse, shape check, precedence and gaps.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { buildSections } = require('./build-sections.cjs');
const { normalizeSidecar } = require('./read-sidecars.cjs');
const { attachDocFiles } = require('../examples/assemble/attach-doc-files.cjs');

const inputs = ['a', 'b', 'c'].map((name) => ({ name, widget: 'text' }));
const known = new Map(inputs.map((input) => [input.name, input]));
const CLASSES = [{ className: 'X', kind: 'component', file: '/lib/x/x.component.ts' }];

const doc = (label, frontMatter) => ({ label, folder: '/lib/x', frontMatter: { component: 'X', ...frontMatter }, problems: [] });
const attach = (...docs) => {
  const sidecars = new Map();
  attachDocFiles(docs, CLASSES, sidecars);
  return { sidecar: sidecars.get('X'), docs };
};
const sectionsOf = (sidecar, tagged = false) => {
  const gaps = [];
  const list = tagged ? inputs.map((input) => (input.name === 'a' ? { ...input, anatomyTag: { title: 'Tagged', problems: [] } } : input)) : inputs;
  return { ...buildSections({ className: 'X', inputs: list, sidecar, docArgNames: new Set(), known, gaps }), gaps };
};

test('parse: notes keep file order and work next to parts', () => {
  const { sidecar, docs } = attach(doc('x.examples.md', { anatomy: { parts: { body: '.body' }, notes: { 'Do b': ['b'], 'Do a': ['a', 'c'] } } }));
  assert.deepStrictEqual(sidecar.exampleNotes, { file: 'x.examples.md', pairs: [['Do b', ['b']], ['Do a', ['a', 'c']]] });
  assert.deepStrictEqual(sidecar.parts, { body: '.body' });
  assert.deepStrictEqual(docs[0].problems, []);
});

test('wrong shape: a check error names the file', () => {
  ['text', ['a'], { 'Do a': 'a' }, { 'Do a': [1] }].forEach((notes) => {
    const { sidecar, docs } = attach(doc('bad.examples.md', { anatomy: { notes } }));
    assert.strictEqual(sidecar.exampleNotes, undefined);
    assert.ok(docs[0].problems.some((problem) => problem.level === 'error' && problem.file === 'bad.examples.md' && problem.message.includes('anatomy.notes')));
  });
});

test('precedence: examples notes win over the docs file and auto', () => {
  const { sidecar } = attach(doc('x.examples.md', { anatomy: { notes: { 'Do b': ['b'] } } }));
  const withDocs = { ...sidecar, ...normalizeSidecar({ component: 'X', anatomy: { 'Docs note': ['a'] } }), exampleNotes: sidecar.exampleNotes };
  const result = sectionsOf(withDocs);
  assert.strictEqual(result.source, 'examples');
  assert.deepStrictEqual(result.sections.map((section) => section.title), ['Do b']);
  assert.ok(result.gaps.some((gap) => gap.includes('docs file anatomy ignored because examples file x.examples.md notes win')));
  assert.strictEqual(sectionsOf(normalizeSidecar({ component: 'X' })).source, 'auto');
});

test('precedence: @anatomy tags win over examples notes', () => {
  const { sidecar } = attach(doc('x.examples.md', { anatomy: { notes: { 'Do b': ['b'] } } }));
  const result = sectionsOf(sidecar, true);
  assert.strictEqual(result.source, 'tags');
  assert.deepStrictEqual(result.sections.map((section) => section.title), ['Tagged']);
  assert.ok(result.gaps.some((gap) => gap.includes('Do b') && gap.includes('ignored because @anatomy tags win')));
});

test('unknown input makes a gap and is left out', () => {
  const { sidecar } = attach(doc('x.examples.md', { anatomy: { notes: { 'Do b': ['b', 'nope'] } } }));
  const result = sectionsOf(sidecar);
  assert.deepStrictEqual(result.sections[0].inputs, ['b']);
  assert.ok(result.gaps.some((gap) => gap.includes('nope') && gap.includes('not an input or doc arg')));
});

test('several examples files: the first wins, the others make a gap', () => {
  const { sidecar } = attach(doc('a.examples.md', { anatomy: { notes: { First: ['a'] } } }), doc('b.examples.md', { anatomy: { notes: { Second: ['b'] } } }));
  const result = sectionsOf(sidecar);
  assert.deepStrictEqual(result.sections.map((section) => section.title), ['First']);
  assert.ok(result.gaps.some((gap) => gap.includes('b.examples.md') && gap.includes('ignored because a.examples.md')));
});
