const test = require('node:test');
const assert = require('node:assert/strict');
const { contrastRatio } = require('./color-space.cjs');
const { seedTokens, MINIMUM_CONTRAST, SURFACES } = require('./seed-tokens.cjs');
const { PRESETS } = require('./theme-presets.cjs');

const SEEDS = [
  ...PRESETS.map((preset) => preset.seed),
  '#d32f2f', '#e65100', '#f9a825', '#c0ca33', '#43a047', '#00897b',
  '#00acc1', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60', '#ff00ff',
  '#777777', '#000000', '#ffffff', '#f00', '#ffff00',
];

const atLeast = (first, second) => assert.ok(contrastRatio(first, second) >= MINIMUM_CONTRAST, `${first} on ${second} is ${contrastRatio(first, second).toFixed(2)}`);

SEEDS.forEach((seed) => {
  test(`light tokens of ${seed} meet the contrast rules`, () => {
    const { light } = seedTokens(seed);
    SURFACES.light.primary.forEach((background) => atLeast(light['--primary'], background));
    atLeast(light['--on-primary'], light['--primary']);
    atLeast(light['--tok-key'], SURFACES.light.code);
  });

  test(`dark tokens of ${seed} meet the contrast rules`, () => {
    const { dark } = seedTokens(seed);
    SURFACES.dark.primary.forEach((background) => atLeast(dark['--primary'], background));
    atLeast(dark['--on-primary'], dark['--primary']);
    atLeast(dark['--tok-key'], SURFACES.dark.code);
  });
});

test('the hover colour is a step darker in light and lighter in dark', () => {
  const { light, dark } = seedTokens('#0f766e');
  assert.ok(contrastRatio(light['--primary-hover'], '#ffffff') > contrastRatio(light['--primary'], '#ffffff'));
  assert.ok(contrastRatio(dark['--primary-hover'], '#101317') > contrastRatio(dark['--primary'], '#101317'));
});

test('the weak colours are the primary colour at 8 and 14 percent alpha', () => {
  const { light } = seedTokens('#0f766e');
  assert.match(light['--primary-weak'], /^rgba\(\d+, \d+, \d+, 0\.08\)$/);
  assert.match(light['--primary-weak-2'], /^rgba\(\d+, \d+, \d+, 0\.14\)$/);
});

test('the tokens have exactly the six names', () => {
  const names = ['--primary', '--primary-hover', '--on-primary', '--primary-weak', '--primary-weak-2', '--tok-key'].sort();
  const { light, dark } = seedTokens('#6d4aff');
  assert.deepEqual(Object.keys(light).sort(), names);
  assert.deepEqual(Object.keys(dark).sort(), names);
});
