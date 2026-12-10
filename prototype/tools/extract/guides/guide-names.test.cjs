#!/usr/bin/env node
/*
 * Proves the names and the order of guides: title, group, slug, summary, sort.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { guideTitle, guideGroup, slugOf, summaryOf, sortGuides, words } = require('./guide-names.cjs');

const heading = (text, depth = 1) => ({ depth, text });

test('the first H1 is the title', () => {
  assert.strictEqual(guideTitle('docs/a.md', [heading('Sub', 2), heading('First'), heading('Second')]), 'First');
});

test('CONTRIBUTING and CHANGELOG have fixed titles at the root only', () => {
  assert.strictEqual(guideTitle('CONTRIBUTING.md', [heading('How to help')]), 'Contributing');
  assert.strictEqual(guideTitle('CHANGELOG.md', []), 'Changelog');
  assert.strictEqual(guideTitle('docs/CHANGELOG.md', []), 'CHANGELOG');
  assert.strictEqual(guideTitle('docs/CONTRIBUTING.md', [heading('Our rules')]), 'Our rules');
});

test('a README with no H1 is Introduction at the root, the folder name in a sub-folder', () => {
  assert.strictEqual(guideTitle('README.md', []), 'Introduction');
  assert.strictEqual(guideTitle('docs/input-link/README.md', []), 'Input link');
  assert.strictEqual(guideTitle('README.md', [heading('My Lib')]), 'My Lib');
});

test('another file with no H1 gets its file name in words; the {config}/ prefix is ignored', () => {
  assert.strictEqual(guideTitle('docs/getting_started.md', []), 'Getting started');
  assert.strictEqual(guideTitle('{config}/architecture/x-ray.md', []), 'X ray');
  assert.strictEqual(guideTitle('{config}/CONTRIBUTING.md', []), 'Contributing');
});

test('words: acronyms, names with spaces and names in capitals', () => {
  assert.strictEqual(words('faq'), 'FAQ');
  assert.strictEqual(words('Focus-Only Styling'), 'Focus-Only Styling');
  assert.strictEqual(words('ADR'), 'ADR');
  assert.strictEqual(words('input-link_migration'), 'Input link migration');
  assert.strictEqual(words('RELEASE-NOTES'), 'Release notes');
});

test('guideGroup: root, folders in words, hyphens kept in names with spaces', () => {
  assert.deepStrictEqual(guideGroup('README.md'), ['Overview']);
  assert.deepStrictEqual(guideGroup('docs/a.md'), ['Docs']);
  assert.deepStrictEqual(guideGroup('docs/ADR/ACME Auto Complete Multiple/ADR.md'), ['Docs', 'ADR', 'ACME Auto Complete Multiple']);
  assert.deepStrictEqual(guideGroup('docs/Focus-Only Styling/x.md'), ['Docs', 'Focus-Only Styling']);
  assert.deepStrictEqual(guideGroup('{config}/architecture/x.md'), ['Architecture']);
});

test('slugOf: lower case, "/" kept, duplicates get -2', () => {
  const used = new Set();
  assert.strictEqual(slugOf('docs/ADR/My Topic/ADR.md', used), 'docs/adr/my-topic/adr');
  assert.strictEqual(slugOf('docs/Migrations/Input_Link.md', used), 'docs/migrations/input-link');
  assert.strictEqual(slugOf('docs/adr/my-topic/adr.md', used), 'docs/adr/my-topic/adr-2');
  assert.strictEqual(slugOf('docs/adr/my-topic/adr.MD', used), 'docs/adr/my-topic/adr-3');
  assert.strictEqual(slugOf('{config}/architecture/x.md', used), 'architecture/x');
});

test('summaryOf: first sentence of the first paragraph, tags removed, entities decoded', () => {
  assert.strictEqual(summaryOf('<h1>T</h1><p>Use <code>a &amp; b</code> &lt;now&gt;. Then more.</p><p>Second.</p>'), 'Use a & b <now>.');
  assert.strictEqual(summaryOf('<h1>T</h1>'), '');
  assert.strictEqual(summaryOf('<p>No end mark here</p>'), 'No end mark here');
});

test('summaryOf cuts a long sentence at 160 characters with an ellipsis', () => {
  const long = `<p>${'word '.repeat(60)}end.</p>`;
  const summary = summaryOf(long);
  assert.ok(summary.endsWith('…'));
  assert.ok(summary.length <= 160);
});

const guideOf = (file, title = file) => ({ file, title, group: guideGroup(file) });
const filesOf = (guides) => guides.map((guide) => guide.file);

test('sortGuides: root group first, README first in a group, then A to Z', () => {
  const sorted = sortGuides([guideOf('docs/b.md'), guideOf('docs/README.md', 'Z'), guideOf('docs/a.md'), guideOf('CHANGELOG.md')], []);
  assert.deepStrictEqual(filesOf(sorted), ['CHANGELOG.md', 'docs/README.md', 'docs/a.md', 'docs/b.md']);
});

test('sortGuides: own guides of a folder come before its sub-folders', () => {
  const sorted = sortGuides([guideOf('docs/ADR/x.md'), guideOf('docs/z.md')], []);
  assert.deepStrictEqual(filesOf(sorted), ['docs/z.md', 'docs/ADR/x.md']);
});

test('sortGuides: config order wins for files and folders', () => {
  const guides = [guideOf('README.md'), guideOf('CONTRIBUTING.md'), guideOf('docs/a/x.md'), guideOf('docs/b/y.md')];
  assert.deepStrictEqual(filesOf(sortGuides(guides, ['CONTRIBUTING.md', 'README.md'])).slice(0, 2), ['CONTRIBUTING.md', 'README.md']);
  assert.deepStrictEqual(filesOf(sortGuides(guides, ['docs/b'])).slice(0, 2), ['docs/b/y.md', 'docs/a/x.md']);
});
