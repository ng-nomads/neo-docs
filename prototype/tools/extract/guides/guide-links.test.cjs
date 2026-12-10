#!/usr/bin/env node
/*
 * Proves how links and images of a guide are rewritten for the hash routes of the site.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { createGuideLinks, entryFileMap } = require('./guide-links.cjs');

const slugByFile = new Map([['docs/other.md', 'docs/other'], ['docs/My Guide.md', 'docs/my-guide'], ['README.md', 'readme']]);
const entryByFile = new Map([
  ['src/lib/button/button.component.ts', 'button'],
  ['src/lib/button', 'button'],
  ['src/lib/tabs/tabs.component.ts', 'tabs'],
]);

function linksFor(file = 'docs/index.md', copyImage = () => null) {
  const problems = [];
  const links = createGuideLinks({ file, slug: 'docs/index', idPrefix: 'g-', slugByFile, entryByFile, copyImage, problems });
  return { ...links, problems };
}

test('a link to another guide gives its route, with an anchor as ?at=', () => {
  const { resolveLink } = linksFor();
  assert.strictEqual(resolveLink('other.md'), '#/guides/docs/other');
  assert.strictEqual(resolveLink('./other.md#Part One'), '#/guides/docs/other?at=g-part-one');
  assert.strictEqual(resolveLink('../README.md'), '#/guides/readme');
});

test('an in-page anchor opens the own route', () => {
  assert.strictEqual(linksFor().resolveLink('#Part Two'), '#/guides/docs/index?at=g-part-two');
});

test('encoded spaces are decoded', () => {
  assert.strictEqual(linksFor().resolveLink('My%20Guide.md'), '#/guides/docs/my-guide');
});

test('a link to a component file or its folder README gives the component page', () => {
  const { resolveLink, problems } = linksFor();
  assert.strictEqual(resolveLink('../src/lib/button/button.component.ts'), '#/button/overview');
  assert.strictEqual(resolveLink('../src/lib/button/README.md'), '#/button/overview');
  assert.deepStrictEqual(problems, []);
});

test('a path suffix of three segments that matches one component works, a short one does not', () => {
  const { resolveLink, problems } = linksFor();
  assert.strictEqual(resolveLink('lib/tabs/tabs.component.ts'), '#/tabs/overview');
  assert.strictEqual(resolveLink('tabs/tabs.component.ts'), null);
  assert.strictEqual(problems.length, 1);
});

test('a suffix that matches two components is not guessed', () => {
  const map = new Map([['a/lib/x/x.ts', 'one'], ['b/lib/x/x.ts', 'two']]);
  const problems = [];
  const { resolveLink } = createGuideLinks({ file: 'README.md', slug: 'readme', idPrefix: 'g-', slugByFile, entryByFile: map, copyImage: () => null, problems });
  assert.strictEqual(resolveLink('lib/x/x.ts'), null);
});

test('absolute URLs stay unchanged', () => {
  const { resolveLink } = linksFor();
  ['https://example.com/a', 'http://example.com', 'mailto:me@example.com'].forEach((href) => assert.strictEqual(resolveLink(href), href));
});

test('an unknown relative link gives null and a problem line', () => {
  const { resolveLink, problems } = linksFor();
  assert.strictEqual(resolveLink('missing.md'), null);
  assert.strictEqual(problems.length, 1);
  assert.ok(problems[0].startsWith('guides: '));
  assert.ok(problems[0].includes('missing.md'));
});

test('an image is whatever copyImage returns, from the path next to the guide', () => {
  const asked = [];
  const { resolveImage, problems } = linksFor('docs/index.md', (file) => { asked.push(file); return `data/guide-files/${path.basename(file)}`; });
  assert.strictEqual(resolveImage('img/up.png'), 'data/guide-files/up.png');
  assert.deepStrictEqual(asked, ['docs/img/up.png']);
  assert.strictEqual(resolveImage('https://example.com/a.png'), 'https://example.com/a.png');
  assert.deepStrictEqual(problems, []);
});

test('an image that cannot be copied is a problem', () => {
  const { resolveImage, problems } = linksFor();
  assert.strictEqual(resolveImage('gone.png'), null);
  assert.ok(problems[0].startsWith('guides: '));
});

test('entryFileMap maps the component file and its folder, the first entry wins the folder', () => {
  const entries = [{ id: 'button', path: 'lib/button/button.component.ts' }, { id: 'button-group', path: 'lib/button/group.component.ts' }];
  const map = entryFileMap(entries, { libraryRoot: '/repo', sourceDir: '/repo/src' });
  assert.strictEqual(map.get('src/lib/button/button.component.ts'), 'button');
  assert.strictEqual(map.get('src/lib/button/group.component.ts'), 'button-group');
  assert.strictEqual(map.get('src/lib/button'), 'button');
});
