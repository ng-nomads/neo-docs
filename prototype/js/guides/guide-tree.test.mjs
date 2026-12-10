// Tests for guide-tree.js: the group tree of the Guides menu and the guides index.
import test from 'node:test';
import assert from 'node:assert/strict';
import { childrenOf, firstSlugs, folderUnder, guideTree, nodeOf, nodeOfGuide, rowNote, startKey } from './guide-tree.js';

const guideWith = (slug, group, summary = '') => ({
  slug, file: `${slug}.md`, title: slug, group, summary, words: 100, headings: [], hasMermaid: false,
});

const GUIDES = [
  guideWith('readme', ['Overview'], 'To build the project, run:'),
  guideWith('docs/faq', ['Docs'], 'Answers to the questions we get most.'),
  guideWith('docs/migrations/a', ['Docs', 'Migrations']),
  guideWith('docs/migrations/b', ['Docs', 'Migrations']),
  guideWith('docs/adr/x/adr', ['Docs', 'ADR', 'X']),
  guideWith('docs/adr/x/tdd', ['Docs', 'ADR', 'X']),
  guideWith('docs/adr/y/adr', ['Docs', 'ADR', 'Y']),
  guideWith('docs/lonely/one', ['Docs', 'Lonely']),
];

const INDEX = {
  count: GUIDES.length,
  groups: [
    { path: ['Overview'], slugs: ['readme'] },
    { path: ['Docs'], slugs: ['docs/faq'] },
    { path: ['Docs', 'Migrations'], slugs: ['docs/migrations/a', 'docs/migrations/b'] },
    { path: ['Docs', 'ADR', 'X'], slugs: ['docs/adr/x/adr', 'docs/adr/x/tdd'] },
    { path: ['Docs', 'ADR', 'Y'], slugs: ['docs/adr/y/adr'] },
    { path: ['Docs', 'Lonely'], slugs: ['docs/lonely/one'] },
  ],
  guides: GUIDES,
};

test('guideTree: top groups, then sub-groups; deeper folders join; one-guide sub-groups have no node', () => {
  assert.deepEqual(guideTree(INDEX).map((node) => [node.key, node.depth, node.slugs.length]), [
    ['Overview', 0, 1], ['Docs', 0, 7], ['Docs/Migrations', 1, 2], ['Docs/ADR', 1, 3],
  ]);
  assert.deepEqual(nodeOf(INDEX, 'Docs').own, ['docs/faq', 'docs/lonely/one']);
  assert.deepEqual(childrenOf(INDEX, 'Docs').map((node) => node.label), ['Migrations', 'ADR']);
});

test('nodeOfGuide and startKey: the smallest node of the guide, else the first node', () => {
  assert.equal(nodeOfGuide(INDEX, GUIDES[5]).key, 'Docs/ADR');
  assert.equal(nodeOfGuide(INDEX, GUIDES[7]).key, 'Docs');
  assert.equal(startKey(INDEX, 'docs/migrations/b'), 'Docs/Migrations');
  assert.equal(startKey(INDEX, ''), 'Overview');
});

test('rowNote: the folder under the node, else a summary that says something, else the file', () => {
  const docs = nodeOf(INDEX, 'Docs');
  const adr = nodeOf(INDEX, 'Docs/ADR');
  assert.equal(folderUnder(docs, GUIDES[4]), 'ADR › X');
  assert.equal(rowNote(adr, GUIDES[4]), 'X');
  assert.equal(rowNote(docs, GUIDES[1]), 'Answers to the questions we get most.');
  assert.equal(rowNote(nodeOf(INDEX, 'Overview'), GUIDES[0]), 'readme.md');
});

test('firstSlugs: the first rows, and the open guide takes the last place when it is after them', () => {
  const docs = nodeOf(INDEX, 'Docs');
  assert.deepEqual(firstSlugs(docs, 2, ''), ['docs/faq', 'docs/lonely/one']);
  assert.deepEqual(firstSlugs(docs, 2, 'docs/adr/y/adr'), ['docs/faq', 'docs/adr/y/adr']);
  assert.deepEqual(firstSlugs(docs, 2, 'readme'), ['docs/faq', 'docs/lonely/one']);
});
