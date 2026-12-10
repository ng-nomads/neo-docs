#!/usr/bin/env node
/*
 * Proves the `relations` config block: the default, the validation lines, and the union of the
 * top-level list and the list of one library (docs/PLAN.md 4.r). Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { readRelationsConfig, mergeRelations } = require('./relations-config.cjs');
const { mergeLibrarySettings } = require('./merge-settings.cjs');

const messageOf = (action) => { try { action(); } catch (error) { return error.message; } return ''; };

test('the default hides nothing', () => {
  assert.deepStrictEqual(readRelationsConfig(undefined), { exclude: [] });
  assert.deepStrictEqual(readRelationsConfig({}), { exclude: [] });
});

test('a list of patterns is read, trimmed and made unique', () => {
  assert.deepStrictEqual(readRelationsConfig({ exclude: ['@angular/*', ' rxjs* ', '@angular/*'] }).exclude, ['@angular/*', 'rxjs*']);
});

test('a wrong value stops with one clear line', () => {
  assert.match(messageOf(() => readRelationsConfig({ exclude: ['rxjs*', 3] })), /^Config error: relations\.exclude must be a list of text patterns, and 3 is not a pattern\.$/);
  assert.match(messageOf(() => readRelationsConfig({ exclude: '@angular/*' })), /^Config error: relations\.exclude must be a list of text patterns/);
  assert.match(messageOf(() => readRelationsConfig({ exclude: [''] })), /is not a pattern/);
  assert.match(messageOf(() => readRelationsConfig([])), /^Config error: relations must be an object/);
  assert.match(messageOf(() => readRelationsConfig({ hide: [] })), /^Config error: relations\.hide is not a known option\. Known options: exclude\.$/);
});

test('the top-level list and the library list are joined', () => {
  assert.deepStrictEqual(mergeRelations({ exclude: ['rxjs*'] }, { exclude: ['@angular/*', 'rxjs*'] }), { exclude: ['rxjs*', '@angular/*'] });
  assert.strictEqual(mergeRelations(undefined, undefined), undefined);
  const raw = { relations: { exclude: ['rxjs*'] }, libraries: {} };
  const merged = mergeLibrarySettings(raw, { relations: { exclude: ['@angular/core#ElementRef'] } }, {});
  assert.deepStrictEqual(merged.relations.exclude, ['rxjs*', '@angular/core#ElementRef']);
  assert.deepStrictEqual(mergeLibrarySettings(raw, {}, {}).relations.exclude, ['rxjs*'], 'a library with no block inherits the top level');
  assert.strictEqual(mergeLibrarySettings({}, {}, {}).relations, undefined);
});
