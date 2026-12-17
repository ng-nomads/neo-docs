const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { llmsFiles, writeLlmsFiles, isLlmsPath } = require('./llms-files.cjs');

const input = (name, type, more = {}) => ({ kind: 'input', api: 'signal', name, property: name, type, control: 'text', typeImports: [], isTypeImportable: true, acceptsString: true, required: false, doc: '', ...more });
const entry = (id, exportName, more = {}) => ({ id, className: exportName, exportName, importFrom: '@x/ui', isPublic: true, kind: 'component', selector: id, doc: '', inputs: [], outputs: [], slots: [], contentQueries: [], examples: [], anatomy: {}, ...more });

const BUTTON = entry('x-button', 'ButtonComponent', {
  doc: 'A push button. Use one per screen.',
  inputs: [
    input('look', 'Look', { control: 'options', options: ['filled', 'text'], default: "'filled'", doc: 'The look.\nSecond line.' }),
    input('label', 'string', { required: true }),
    input('open', 'boolean', { kind: 'model', control: 'boolean', default: 'false', deprecated: true }),
  ],
  outputs: [{ name: 'pressed', type: 'void', doc: 'A press.' }, { name: 'openChange', type: 'boolean', fromModel: 'open' }],
  slots: [{ select: '[icon]', name: 'icon' }, { select: '*', name: 'default' }],
});
const INVENTORY = { entities: [
  { name: 'Look', kind: 'type', isPublic: true, importFrom: '@x/ui', definition: "'filled' | Extra" },
  { name: 'Extra', kind: 'enum', isPublic: false, members: [{ name: 'Big', value: "it's" }] },
  { name: 'Unused', kind: 'interface', isPublic: true, importFrom: '@x/ui', members: [] },
] };

/** A data folder in tmp, removed after the test. */
function dataFolder(context, files) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-llms-'));
  context.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  Object.entries(files).forEach(([file, value]) => {
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    fs.writeFileSync(path.join(folder, file), JSON.stringify(value));
  });
  return folder;
}

const library = (entries, examples = []) => ({ name: '@x/ui', version: '1.2.3', entries, examples });

test('one library: a text and an example per public component, and the full file', (context) => {
  const folder = dataFolder(context, { 'library.json': library([BUTTON, entry('x-inner', 'InnerComponent', { isPublic: false, exportName: null })]), 'inventory.json': INVENTORY });
  const files = llmsFiles(folder);
  assert.deepStrictEqual([...files.keys()], ['llms.txt', 'llms-full.txt', 'llms/x-button.llms.txt', 'llms/x-button.example.ts']);
  const full = files.get('llms-full.txt');
  assert.match(full, /^# @x\/ui 1\.2\.3\n/);
  assert.match(full, /- \[ButtonComponent\]\(llms\/x-button\.llms\.txt\): A push button\.\n/);
  assert.match(full, /\n## ButtonComponent\n[\s\S]*\n### Inputs\n/);
  assert.doesNotMatch(full, /InnerComponent/);
});

test('llms.txt is an index: title, summary, then sections of links', (context) => {
  const folder = dataFolder(context, { 'library.json': library([BUTTON, entry('xFocus', 'FocusDirective', { kind: 'directive' })]) });
  const index = llmsFiles(folder).get('llms.txt');
  assert.match(index, /^# @x\/ui\n\n> .+\n/);
  assert.deepStrictEqual(index.match(/^#+ .*$/gm), ['# @x/ui', '## Components', '## Directives', '## Full text']);
  assert.match(index, /## Components\n\n- \[ButtonComponent\]\(llms\/x-button\.llms\.txt\): A push button\.\n\n## Directives\n\n- \[FocusDirective\]/);
});

test('the component text has the API, the marks and the types it uses', (context) => {
  const folder = dataFolder(context, { 'library.json': library([BUTTON]), 'inventory.json': INVENTORY });
  const text = llmsFiles(folder).get('llms/x-button.llms.txt');
  assert.match(text, /import \{ ButtonComponent \} from '@x\/ui';/);
  assert.match(text, /- `look: Look = 'filled'`: The look\.\n {2}Second line\. Values: `"filled"`, `"text"`\./);
  assert.match(text, /- `label: string` \(required\)/);
  assert.match(text, /- `open: boolean = false` \(two-way, deprecated\)/);
  assert.match(text, /- `pressed: void`: A press\./);
  assert.doesNotMatch(text, /openChange/);
  assert.match(text, /- `\[icon\]`\n- Default slot/);
  assert.match(text, /type Look = 'filled' \| Extra;/);
  assert.match(text, /not exported: do not import it\nenum Extra \{\n {2}Big = 'it\\'s',/);
  assert.doesNotMatch(text, /Unused/);
});

test('the example is generated from the API when no example is written', (context) => {
  const files = llmsFiles(dataFolder(context, { 'library.json': library([BUTTON]), 'inventory.json': INVENTORY }));
  const code = files.get('llms/x-button.example.ts');
  assert.match(code, /import \{ ButtonComponent \} from '@x\/ui';/);
  assert.match(code, /label="Label"/);
  assert.match(code, /\(pressed\)="onPressed\(\)"/);
  assert.match(files.get('llms/x-button.llms.txt'), /Generated from the API/);
});

test('a generated example does not bind an input whose sample is its null default', (context) => {
  const inputs = [input('disabled', 'boolean | null', { control: 'boolean', default: 'null' })];
  const card = entry('x-card', 'CardComponent', { inputs, anatomy: { samples: { Default: { disabled: null } } } });
  const files = llmsFiles(dataFolder(context, { 'library.json': library([card]) }));
  assert.doesNotMatch(files.get('llms/x-card.example.ts'), /disabled/);
});

test('the first written example is the example file, the others are in the text', (context) => {
  const examples = [{ id: 'one', title: 'One', code: '// one\n', html: '<x-button />' }, { id: 'two', title: 'Two', description: 'The second.', code: '// two\n', html: '<x-button label="2" />' }];
  const files = llmsFiles(dataFolder(context, { 'library.json': library([{ ...BUTTON, examples: ['one', 'two'] }], examples) }));
  assert.strictEqual(files.get('llms/x-button.example.ts'), '// one\n');
  assert.match(files.get('llms/x-button.llms.txt'), /### Two\n\nThe second\.\n\n```html\n<x-button label="2" \/>\n```/);
});

test('more than one library: a folder per library, one full file', (context) => {
  const site = { workspace: { name: 'shop' }, libraries: ['a', 'b'].map((slug) => ({ slug, files: { library: `libraries/${slug}/library.js` } })) };
  const folder = dataFolder(context, { 'site.json': site, 'library.json': library([BUTTON]), 'libraries/a/library.json': library([BUTTON]), 'libraries/b/library.json': { ...library([BUTTON]), name: '@x/b' } });
  const files = llmsFiles(folder);
  assert.ok(files.has('llms/a/x-button.llms.txt') && files.has('llms/b/x-button.example.ts'));
  assert.match(files.get('llms.txt'), /^# shop\n[\s\S]*\n## @x\/ui: components\n[\s\S]*\n## @x\/b: components\n/);
  assert.match(files.get('llms-full.txt'), /# @x\/ui 1\.2\.3[\s\S]*\(llms\/b\/x-button\.llms\.txt\)/);
});

test('the files are written into the site folder', (context) => {
  const folder = dataFolder(context, { 'data/library.json': library([BUTTON]) });
  assert.strictEqual(writeLlmsFiles(path.join(folder, 'data'), folder), 4);
  assert.ok(fs.existsSync(path.join(folder, 'llms-full.txt')) && fs.existsSync(path.join(folder, 'llms/x-button.example.ts')));
});

test('the dev server answers only the llms paths', () => {
  assert.deepStrictEqual(['/llms.txt', '/llms-full.txt', '/llms/x.llms.txt', '/llms-full.txt.js', '/index.html'].map(isLlmsPath), [true, true, true, false, false]);
});
