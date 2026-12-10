#!/usr/bin/env node
/*
 * Proves the render samples: samples from types, the template rule for `any` inputs, injected data,
 * structural directives, parents with their host template, and story args (fixtures/sample-card.ts
 * and its story file). Uses the TypeScript of the library repo (read-only).
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { extractLibrary } = require('../extract-library.cjs');
const { findReads } = require('../types/template-sample.cjs');
const { usesSelector, parseSelector } = require('./selector-parts.cjs');

const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;

const repoRoot = readTrial().libraryRoot;
const fixtures = path.join(__dirname, '../fixtures');
const extracted = extractLibrary({ repoRoot, libraryDir: fixtures, packageJson: { name: 'fixture-lib', version: '0.0.0' }, docsConfig: { samples: { number: 1, boolean: false } } });
const card = extracted.entries.find((entry) => entry.className === 'SampleCardComponent');
const row = extracted.entries.find((entry) => entry.className === 'FixtureRowDirective');
const inputOf = (name) => card.inputs.find((input) => input.name === name);

test('type sample: list of 3, field-name strings, numbers by index, enum first member, nested object', () => {
  const rows = inputOf('rows').sample;
  assert.strictEqual(rows.length, 3);
  assert.deepStrictEqual(rows[0], { id: 'id-1', title: 'Title 1', count: 1, tone: 'calm', owner: { name: 'Name 1' } });
  assert.strictEqual(rows[2].title, 'Title 3');
});

test('type sample: optional fields with a value of their own are left out, code classes have no sample', () => {
  assert.ok(!('done' in inputOf('rows').sample[0]) && !('open' in inputOf('rows').sample[0]));
  assert.strictEqual(inputOf('service').sample, undefined);
});

test('template rule: x[keyInput] gives the key and an object; x.field gives a field; x?.field is skipped', () => {
  assert.deepStrictEqual(inputOf('cardDetail').sample, { label: 'Label', count: 1 });
  assert.strictEqual(inputOf('labelKey').sample, 'label');
  assert.strictEqual(inputOf('countKey').sample, 'count');
  assert.deepStrictEqual(inputOf('item').sample, { title: 'Title' });
});

test('template reads: a method call means no sample', () => {
  assert.deepStrictEqual(findReads('{{ editor.isActive("b") }} {{ editor.name }}', 'editor'), { keys: [], fields: ['name'], hasCalls: true });
  assert.deepStrictEqual(findReads('{{ other.editor.name }}', 'editor').fields, []);
});

test('injected data: a token from a package with a typed value gets a sample', () => {
  assert.deepStrictEqual(card.injectedData, [{ token: 'APP_ID', from: '@angular/core', sample: { title: 'Title' } }]);
});

test('structural directive: needsTemplate, query parent, host template with 3 children', () => {
  assert.strictEqual(row.needsTemplate, true);
  assert.deepStrictEqual(row.parents, [{ id: card.id, via: 'query' }]);
  assert.strictEqual(row.parentHost.parentId, card.id);
  assert.match(row.parentHost.template, /^<fixture-sample-card \[rows\]="values\['fixture-sample-card'\]\['rows'\]">/);
  assert.strictEqual((row.parentHost.template.match(/<ng-template fixtureRow>Row \d<\/ng-template>/g) || []).length, 3);
  assert.strictEqual(row.parentHost.values['fixture-sample-card'].rows.length, 1);
});

test('story args: meta args, then Playground args; unknown names, bad options and code are left out', () => {
  const start = card.anatomy.samples.Default;
  assert.strictEqual(start.labelKey, 'name');
  assert.strictEqual(start.countKey, 'total');
  assert.deepStrictEqual(start.rows, [{ id: 'a', title: 'Alpha', count: 2, tone: 'calm', owner: { name: 'Ada' } }]);
  assert.ok(!('size' in start) && !('unknownArg' in start) && !('service' in start));
  assert.strictEqual(card.anatomy.samplesFrom, 'story Playground');
  assert.deepStrictEqual(card.anatomy.sampleContent, { Default: 'Hello' });
});

test('selectors: parse and find in a template', () => {
  assert.deepStrictEqual(parseSelector('mat-calendar[acmeWeek], [x]'), [{ tag: 'mat-calendar', attributes: ['acmeWeek'] }, { tag: null, attributes: ['x'] }]);
  assert.ok(usesSelector('<mat-calendar\n  [acmeWeek]="on" />', 'mat-calendar[acmeWeek]'));
  assert.ok(usesSelector('<ng-template fixtureRow let-row>', 'ng-template[fixtureRow]'));
  assert.ok(!usesSelector('<mat-calendar acmeWeekly>', 'mat-calendar[acmeWeek]'));
  assert.ok(!usesSelector('<acme-tab-items>', 'acme-tab-item'));
});
