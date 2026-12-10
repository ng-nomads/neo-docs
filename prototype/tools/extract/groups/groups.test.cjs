const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const typescript = require(require.resolve('typescript', { paths: [path.join(__dirname, '../../../../preview'), __dirname] }));
const { readGroupTag, parseGroupPath } = require('./read-group-tag.cjs');
const { resolveGroup } = require('./resolve-group.cjs');
const { dropCommonRoot } = require('./common-root.cjs');
const { readStoryTitle, parseStoryTitle } = require('../stories/read-story-title.cjs');

function classOf(source) {
  const file = typescript.createSourceFile('x.ts', source, typescript.ScriptTarget.Latest, true);
  return file.statements.find(typescript.isClassDeclaration);
}

test('the tag gives the path, and the tag name comes from the config', () => {
  const node = classOf('/** A card.\n * @docsGroup Organisms / Analytics\n * @category Atoms\n */\nclass A {}');
  assert.deepEqual(readGroupTag(typescript, node, 'docsGroup'), ['Organisms', 'Analytics']);
  assert.deepEqual(readGroupTag(typescript, node, 'category'), ['Atoms']);
  assert.equal(readGroupTag(typescript, node, 'missing'), null);
  assert.equal(readGroupTag(typescript, classOf('/** @docsGroup */\nclass A {}'), 'docsGroup'), null);
  assert.deepEqual(parseGroupPath(' A//B /'), ['A', 'B']);
});

test('a story title is a path only when it has a slash', () => {
  assert.deepEqual(parseStoryTitle('Enterprise Components/Navigation/Filter Presets'), { path: ['Enterprise Components', 'Navigation'], name: 'Filter Presets' });
  assert.equal(parseStoryTitle('Button'), null);
  assert.equal(parseStoryTitle('Gallery Viewer (1 of 5)'), null);
});

test('only the title of the default-export meta counts, not prose title: text', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-groups-'));
  fs.writeFileSync(path.join(folder, 'a.stories.ts'), [
    "const meta = { title: 'Lib/Navigation/Filter Presets', component: FilterComponent, parameters: { docs: { description: { component: 'title: Wrong/Prose' } } } };",
    'export default meta;',
    "export const One = { args: { title: 'Args/Not/Meta' } };",
  ].join('\n'));
  fs.writeFileSync(path.join(folder, 'b.stories.ts'), "export default { component: OtherComponent, title: 'Lib/Other/Thing' };");
  assert.deepEqual(readStoryTitle(typescript, folder, 'FilterComponent'), { path: ['Lib', 'Navigation'], name: 'Filter Presets' });
  assert.deepEqual(readStoryTitle(typescript, folder, 'OtherComponent'), { path: ['Lib', 'Other'], name: 'Thing' });
  assert.equal(readStoryTitle(typescript, folder, 'NoneComponent'), null);
  fs.rmSync(folder, { recursive: true });
});

test('a story file with no meta title gives no group', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-docs-groups-'));
  fs.writeFileSync(path.join(folder, 'a.stories.ts'), "export default { component: AComponent };\nexport const S = { args: { title: 'A/B/C' } };");
  assert.equal(readStoryTitle(typescript, folder, 'AComponent'), null);
  fs.rmSync(folder, { recursive: true });
});

test('precedence: tag, then story, then folder', () => {
  const storyTitle = { path: ['S', 'T'], name: 'Name' };
  const tagPath = ['Tag'];
  assert.deepEqual(resolveGroup({ tagPath, storyTitle }, { fromStories: true }), { groupPath: ['Tag'], groupSource: 'tag', title: 'Name' });
  assert.deepEqual(resolveGroup({ tagPath: null, storyTitle }, { fromStories: true }), { groupPath: ['S', 'T'], groupSource: 'story', title: 'Name' });
  assert.deepEqual(resolveGroup({ tagPath: null, storyTitle }, { fromStories: false }), { groupPath: null, groupSource: 'folder' });
  assert.deepEqual(resolveGroup({ tagPath: null, storyTitle: null }, { fromStories: true }), { groupPath: null, groupSource: 'folder' });
});

test('a first segment that all story paths share is dropped', () => {
  const entries = [
    { groupSource: 'story', groupPath: ['Root', 'A'] },
    { groupSource: 'story', groupPath: ['Root', 'B', 'C'] },
    { groupSource: 'tag', groupPath: ['Other'] },
    { groupSource: 'folder', groupPath: null },
  ];
  dropCommonRoot(entries);
  assert.deepEqual(entries.map((entry) => entry.groupPath), [['A'], ['B', 'C'], ['Other'], null]);
});

test('different first segments stay, and a path with only the root goes back to the folder', () => {
  const different = [{ groupSource: 'story', groupPath: ['Root', 'A'] }, { groupSource: 'story', groupPath: ['Pages'] }];
  dropCommonRoot(different);
  assert.deepEqual(different.map((entry) => entry.groupPath), [['Root', 'A'], ['Pages']]);
  const rootOnly = [{ groupSource: 'story', groupPath: ['Root'] }, { groupSource: 'story', groupPath: ['Root', 'A'] }];
  dropCommonRoot(rootOnly);
  assert.deepEqual(rootOnly, [{ groupSource: 'folder', groupPath: null }, { groupSource: 'story', groupPath: ['A'] }]);
});

test('groups.folders: the longest folder wins, a tag or story is never changed, an unused key is reported', () => {
  const { mapFolders } = require('./map-folders.cjs');
  const entries = [
    { path: 'molecules/inputs/date/date.component.ts', groupSource: 'folder', groupPath: null },
    { path: 'molecules/card/card.component.ts', groupSource: 'folder', groupPath: null },
    { path: 'molecules/inputs/text/text.component.ts', groupSource: 'story', groupPath: ['Input'] },
    { path: 'atoms/icon/icon.component.ts', groupSource: 'folder', groupPath: null },
  ];
  const problems = mapFolders(entries, { molecules: 'General', 'molecules/inputs': 'Input / Pickers', 'organism/typo': 'X' });
  assert.deepEqual(entries.map((entry) => [entry.groupSource, entry.groupPath]), [
    ['folder-map', ['Input', 'Pickers']],
    ['folder-map', ['General']],
    ['story', ['Input']],
    ['folder', null],
  ]);
  assert.deepEqual(problems, ['groups: the folder "organism/typo" in groups.folders holds no entry without a tag or story']);
});
