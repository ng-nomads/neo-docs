#!/usr/bin/env node
/*
 * Proves the `components` config rules: include, exclude, publicOnly, path and name patterns.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { readComponentRules, filterComponents, globToRegExp } = require('./component-filter.cjs');

const LIB = '/lib/src/lib';
const classOf = (className, selector, file) => ({ className, metadata: { selector }, file: `${LIB}/${file}` });
const CLASSES = [
  classOf('ButtonComponent', 'acme-button', 'buttons/button/button.component.ts'),
  classOf('DebugPanelComponent', 'acme-debug-panel', 'internal/debug/debug-panel.component.ts'),
  classOf('TooltipDirective', '[acmeTooltip]', 'tooltip/tooltip.directive.ts'),
];
const run = (components, exported = ['ButtonComponent']) => filterComponents(CLASSES, {
  rules: readComponentRules({ components }),
  libraryDir: LIB,
  isExported: (name) => exported.includes(name),
});
const names = (result) => result.kept.map((entry) => entry.className);

test('no config keeps every class', () => {
  assert.deepStrictEqual(names(run(undefined)), ['ButtonComponent', 'DebugPanelComponent', 'TooltipDirective']);
});

test('exclude by folder glob, class name and selector wildcard', () => {
  assert.deepStrictEqual(names(run({ exclude: ['**/internal/**'] })), ['ButtonComponent', 'TooltipDirective']);
  assert.deepStrictEqual(names(run({ exclude: ['TooltipDirective'] })), ['ButtonComponent', 'DebugPanelComponent']);
  assert.deepStrictEqual(names(run({ exclude: ['acme-debug-*'] })), ['ButtonComponent', 'TooltipDirective']);
});

test('include narrows, exclude wins over include', () => {
  assert.deepStrictEqual(names(run({ include: ['buttons/**', 'tooltip/**'] })), ['ButtonComponent', 'TooltipDirective']);
  assert.deepStrictEqual(names(run({ include: ['buttons/**'], exclude: ['ButtonComponent'] })), []);
});

test('publicOnly keeps only classes exported from the public API', () => {
  const result = run({ publicOnly: true });
  assert.deepStrictEqual(names(result), ['ButtonComponent']);
  assert.strictEqual(result.leftOut, 2);
});

test('a pattern that matches nothing is reported', () => {
  assert.deepStrictEqual(run({ exclude: ['Buton*'] }).problems, ['components: the pattern "Buton*" matches no component or directive']);
});

test('wrong values stop with a clear line', () => {
  assert.throws(() => readComponentRules({ components: { exclude: 'x' } }), /components.exclude must be a list/);
  assert.throws(() => readComponentRules({ components: { publicOnly: 'yes' } }), /publicOnly must be true or false/);
});

test('glob: ** crosses folders, * stays in one folder', () => {
  assert.ok(globToRegExp('**/internal/**').test('a/b/internal/c/d.ts'));
  assert.ok(globToRegExp('**/internal/**').test('internal/d.ts'));
  assert.ok(!globToRegExp('buttons/*.ts').test('buttons/a/b.ts'));
});
