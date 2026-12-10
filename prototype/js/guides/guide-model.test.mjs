// Tests for guide-model.js: addresses, top groups, neighbours, reading time and the hash route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupHref, groupLine, groupSectionId, guideHref, guideOf, neighboursOf, readGuideHash, readingMinutes, siblingsOf,
  topGroups,
} from './guide-model.js';

const guideWith = (slug, group, words = 100) => ({
  slug, file: `${slug}.md`, title: slug, group, summary: '', words, headings: [], hasMermaid: false,
});

const GUIDES = [
  guideWith('readme', ['Overview']),
  guideWith('contributing', ['Overview']),
  guideWith('docs/faq', ['Docs']),
  guideWith('docs/adr/a', ['Docs', 'ADR']),
  guideWith('docs/adr/b', ['Docs', 'ADR']),
];

const INDEX = {
  count: GUIDES.length,
  groups: [
    { path: ['Overview'], slugs: ['readme', 'contributing'] },
    { path: ['Docs'], slugs: ['docs/faq'] },
    { path: ['Docs', 'ADR'], slugs: ['docs/adr/a', 'docs/adr/b'] },
  ],
  guides: GUIDES,
};

const [README, CONTRIBUTING, FAQ, ADR_A, ADR_B] = GUIDES;

test('guideHref adds the heading id URI-encoded, and only when there is one', () => {
  assert.equal(guideHref('docs/faq'), '#/guides/docs/faq');
  assert.equal(guideHref('docs/faq', 'g-intro'), '#/guides/docs/faq?at=g-intro');
  assert.equal(guideHref('readme', 'a b/c'), '#/guides/readme?at=a%20b%2Fc');
});

test('groupHref, groupSectionId and groupLine write the group path', () => {
  assert.equal(groupHref(['Docs', 'ADR']), '#/guides?group=Docs%2FADR');
  assert.equal(groupSectionId(['Docs', 'ADR']), 'guide-group-docs-adr');
  assert.equal(groupSectionId(['Get Started!']), 'guide-group-get-started-');
  assert.equal(groupLine(['Docs', 'ADR']), 'Docs / ADR');
});

test('guideOf finds a guide by slug, and gives undefined for an unknown slug', () => {
  assert.equal(guideOf(INDEX, 'docs/faq'), FAQ);
  assert.equal(guideOf(INDEX, 'docs/faq'), FAQ);
  assert.equal(guideOf(INDEX, 'missing'), undefined);
});

test('topGroups lists the top groups in index order, sums the counts and puts the own group first', () => {
  const tops = topGroups(INDEX);
  assert.deepEqual(tops.map((top) => top.label), ['Overview', 'Docs']);
  assert.deepEqual(tops.map((top) => top.count), [2, 3]);
  assert.deepEqual(tops[1].groups.map((group) => group.path), [['Docs'], ['Docs', 'ADR']]);
});

test('siblingsOf gives the guides of the group in index order, the guide itself included', () => {
  assert.deepEqual(siblingsOf(INDEX, ADR_A), [ADR_A, ADR_B]);
  assert.deepEqual(siblingsOf(INDEX, FAQ), [FAQ]);
  const stray = guideWith('stray', ['Nowhere']);
  assert.deepEqual(siblingsOf(INDEX, stray), [stray]);
});

test('neighboursOf has no previous at the first guide and no next at the last', () => {
  assert.deepEqual(neighboursOf(INDEX, README), { previous: null, next: CONTRIBUTING });
  assert.deepEqual(neighboursOf(INDEX, CONTRIBUTING), { previous: README, next: null });
  assert.deepEqual(neighboursOf(INDEX, ADR_A), { previous: null, next: ADR_B });
});

test('a guide of another group is not a neighbour', () => {
  assert.deepEqual(neighboursOf(INDEX, FAQ), { previous: null, next: null });
  assert.notEqual(neighboursOf(INDEX, ADR_B).previous, FAQ);
});

test('readingMinutes rounds at 220 words a minute and is never below 1', () => {
  assert.equal(readingMinutes(guideWith('a', [], 0)), 1);
  assert.equal(readingMinutes(guideWith('a', [], 220)), 1);
  assert.equal(readingMinutes(guideWith('a', [], 440)), 2);
  assert.equal(readingMinutes(guideWith('a', [], 660)), 3);
});

test('readGuideHash reads the index route, with an optional group', () => {
  assert.deepEqual(readGuideHash('#/guides'), { view: 'index', slug: '', headingId: '', group: '' });
  assert.deepEqual(readGuideHash('#/guides?group=Docs%2FADR'), { view: 'index', slug: '', headingId: '', group: 'Docs/ADR' });
});

test('readGuideHash reads a guide route, with an optional heading id', () => {
  assert.deepEqual(readGuideHash('#/guides/docs/adr/x/adr?at=g-intro'), {
    view: 'page', slug: 'docs/adr/x/adr', headingId: 'g-intro', group: '',
  });
  assert.equal(readGuideHash('#/guides/readme/').slug, 'readme');
});

test('readGuideHash gives null for a route that is not a guides route', () => {
  assert.equal(readGuideHash('#/dashboard'), null);
  assert.equal(readGuideHash('#/guidesx'), null);
  assert.equal(readGuideHash(''), null);
});
