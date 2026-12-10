#!/usr/bin/env node
/*
 * Proves `relations.exclude`: the pattern forms (package glob, scope glob, symbol form), that a
 * declaration of the library is never hidden, and the edge and stats result on a small graph.
 * Run: npm test, or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { createExternalMatcher, hideExternals } = require('./exclude-externals.cjs');

const external = (pkg, name) => ({ id: `external:${pkg}#${name}`, name, package: pkg });
const NG_CLASS = external('@angular/common', 'NgClass');
const COMMON_MODULE = external('@angular/common', 'CommonModule');
const ELEMENT_REF = external('@angular/core', 'ElementRef');
const OBSERVABLE = external('rxjs', 'Observable');
const OPERATORS = external('rxjs/operators', 'map');
const UI_KIT = external('@ng-nomads/ui-kit', 'NnButton');

test('a package name matches that package only', () => {
  const matches = createExternalMatcher(['@angular/common']);
  assert.strictEqual(matches(NG_CLASS), true);
  assert.strictEqual(matches(ELEMENT_REF), false);
  assert.strictEqual(matches(external('@angular/common/http', 'HttpClient')), false);
});

test('a scope glob and a trailing star match more than one package', () => {
  const scope = createExternalMatcher(['@angular/*']);
  assert.deepStrictEqual([NG_CLASS, ELEMENT_REF, OBSERVABLE, UI_KIT].map(scope), [true, true, false, false]);
  assert.strictEqual(scope(external('@angular/common/http', 'HttpClient')), true, '"*" also crosses "/"');
  const rx = createExternalMatcher(['rxjs*']);
  assert.deepStrictEqual([OBSERVABLE, OPERATORS, NG_CLASS].map(rx), [true, true, false]);
});

test('the symbol form needs the package and the name to match', () => {
  const one = createExternalMatcher(['@angular/core#ElementRef']);
  assert.deepStrictEqual([ELEMENT_REF, external('@angular/core', 'Injector'), external('@angular/common', 'ElementRef')].map(one), [true, false, false]);
  const names = createExternalMatcher(['*#Ng*']);
  assert.deepStrictEqual([NG_CLASS, COMMON_MODULE, UI_KIT].map(names), [true, false, false]);
});

test('hideExternals never hides a declaration of the library, also one that the components rules left out', () => {
  const own = { id: 'external:@ng-nomads/ui-kit#Hidden', name: 'Hidden', package: '@ng-nomads/ui-kit', isExcluded: true };
  const result = hideExternals([{ from: 'component:nn-a', to: own.id, type: 'uses-in-template' }], [own], ['*', '*#*'], '@ng-nomads/ui-kit');
  assert.strictEqual(result.externals.length, 1);
  assert.strictEqual(result.edges.length, 1);
  assert.strictEqual(result.hidden.count, 0);
});

test('hideExternals drops the nodes and every edge to them, and counts them', () => {
  const edges = [
    { from: 'component:nn-a', to: NG_CLASS.id, type: 'uses-in-template' },
    { from: 'component:nn-a', to: COMMON_MODULE.id, type: 'imports' },
    { from: 'component:nn-a', to: OBSERVABLE.id, type: 'member-type', via: 'items' },
    { from: 'component:nn-a', to: 'service:store', type: 'injects' },
  ];
  const result = hideExternals(edges, [NG_CLASS, COMMON_MODULE, OBSERVABLE], ['@angular/common'], '@ng-nomads/ui-kit');
  assert.deepStrictEqual(result.externals, [OBSERVABLE]);
  assert.deepStrictEqual(result.edges.map((edge) => edge.to), [OBSERVABLE.id, 'service:store']);
  assert.deepStrictEqual(result.hidden, { count: 2, patterns: ['@angular/common'] });
});

test('no pattern changes nothing', () => {
  const edges = [{ from: 'component:nn-a', to: NG_CLASS.id, type: 'imports' }];
  const result = hideExternals(edges, [NG_CLASS], [], 'x');
  assert.strictEqual(result.edges, edges);
  assert.strictEqual(result.hidden, null);
});
