const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('node:vm');
const { themeHeadHtml, withThemeHead, THEME_PLACEHOLDER } = require('./theme-head.cjs');
const { neoThemeOf } = require('./theme-script.cjs');
const { PRESETS } = require('./theme-presets.cjs');

const base = { mode: 'auto', preset: 'azure', seed: null, tokens: {}, darkTokens: {}, css: null };

test('the head has one rule per preset, per mode, and the site accent', () => {
  const html = themeHeadHtml(base);
  [...PRESETS.map((preset) => preset.id), 'site'].forEach((id) => {
    assert.ok(html.includes(`:root[data-accent="${id}"]{`));
    assert.ok(html.includes(`:root[data-accent="${id}"][data-theme="dark"]{`));
  });
});

test('the default site accent is the azure of today', () => {
  assert.ok(themeHeadHtml(base).includes(':root[data-accent="site"]{--primary:#005cbb;'));
});

test('a seed makes the site accent and the label Library', () => {
  const theme = { ...base, seed: '#0f766e' };
  assert.equal(neoThemeOf(theme).siteLabel, 'Library');
  assert.notEqual(neoThemeOf(theme).presets[0].light, '#005cbb');
});

test('config tokens come after the presets and win by selector', () => {
  const html = themeHeadHtml({ ...base, tokens: { '--radius': '10px' }, darkTokens: { '--primary': '#fff' } });
  assert.ok(html.includes(':root:root:root{--radius:10px}'));
  assert.ok(html.includes(':root:root:root[data-theme="dark"]{--primary:#fff}'));
  assert.equal(neoThemeOf({ ...base, darkTokens: { '--primary': '#fff' } }).isAccentLocked, true);
  assert.equal(neoThemeOf(base).isAccentLocked, false);
});

test('inlined css and json cannot close the style or script element', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'theme-')), 'extra.css');
  fs.writeFileSync(file, 'a::after{content:"</style><script>x</script>"}');
  const html = themeHeadHtml({ ...base, css: file });
  const style = html.slice(html.indexOf('<style'), html.lastIndexOf('</style>'));
  assert.equal(style.includes('</style'), false);
  assert.equal(html.split('</script>').length, 2);
});

test('the script sets the attributes and NEO_THEME', () => {
  const html = themeHeadHtml(base);
  const source = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const attributes = {};
  const window = { matchMedia: () => ({ matches: true }), localStorage: { getItem: (key) => ({ 'neo-accent': 'teal' })[key] ?? null } };
  const document = { documentElement: { setAttribute: (name, value) => { attributes[name] = value; } } };
  vm.runInNewContext(source, { window, document });
  assert.deepEqual(attributes, { 'data-theme': 'dark', 'data-theme-mode': 'auto', 'data-accent': 'teal' });
  assert.equal(window.NEO_THEME.presets.length, PRESETS.length + 1);
});

test('the placeholder comment is replaced', () => {
  const page = withThemeHead(`<head>${THEME_PLACEHOLDER}</head>`, base);
  assert.ok(page.includes('id="neo-theme"'));
  assert.equal(page.includes(THEME_PLACEHOLDER), false);
});

test('the dev theme head prints a config error once and returns nothing', () => {
  const { createThemeHead } = require('./../cli/dev/server/dev-theme-head.cjs');
  const messages = [];
  const original = console.log;
  console.log = (text) => messages.push(text);
  const themeHead = createThemeHead(() => { throw new Error('site.theme.mode must be "light", "dark" or "auto".'); });
  const results = [themeHead(), themeHead()];
  console.log = original;
  assert.deepEqual(results, ['', '']);
  assert.equal(messages.length, 1);
});
