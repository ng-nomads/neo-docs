const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { readThemeConfig } = require('./read-theme-config.cjs');

const resolve = (value) => path.resolve(__dirname, value);
const read = (raw) => readThemeConfig(raw, resolve);

test('no theme gives the defaults', () => {
  assert.deepEqual(read(undefined), { mode: 'auto', preset: 'azure', seed: null, tokens: {}, darkTokens: {}, css: null });
});

test('a full theme is read and the css path is absolute', () => {
  const theme = read({ mode: 'dark', preset: 'teal', seed: '#0F766E', tokens: { '--radius': '10px' }, darkTokens: { '--paper': '#0d1117' }, css: './theme-presets.cjs' });
  assert.equal(theme.mode, 'dark');
  assert.equal(theme.seed, '#0f766e');
  assert.equal(theme.css, path.join(__dirname, 'theme-presets.cjs'));
});

const errors = [
  [{ mode: 'night' }, 'site.theme.mode must be "light", "dark" or "auto".'],
  [{ preset: 'red' }, 'site.theme.preset must be one of: azure, teal, violet, graphite.'],
  [{ seed: 'teal' }, 'site.theme.seed must be a hex colour, for example "#0f766e".'],
  [{ tokens: { primary: 'red' } }, 'site.theme.tokens: "primary" is not a CSS custom property. Start the name with "--".'],
  [{ darkTokens: { '--paper': 'red; x' } }, 'site.theme.darkTokens: the value of "--paper" must be text without ; { } < or >.'],
  [{ tokens: { '--a': 4 } }, 'site.theme.tokens: the value of "--a" must be text without ; { } < or >.'],
  [{ css: './missing.css' }, `site.theme.css: no file at ${path.join(__dirname, 'missing.css')}.`],
  [{ color: 'red' }, 'site.theme has an unknown key "color". Use mode, preset, seed, tokens, darkTokens or css.'],
  ['dark', 'site.theme must be an object.'],
];

errors.forEach(([raw, message]) => {
  test(`error: ${message}`, () => {
    assert.throws(() => read(raw), { message });
  });
});
