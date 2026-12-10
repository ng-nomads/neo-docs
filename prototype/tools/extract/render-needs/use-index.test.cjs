#!/usr/bin/env node
/*
 * Proves that the word index of link-parents.cjs (use-index.cjs) finds the same template and code
 * links as a test of every component: element, attribute, bound, structural and comma selectors,
 * a tag that is only the start of a longer tag, and a name that is only part of a longer name.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const { createUseIndex } = require('./use-index.cjs');
const { selectorPatterns, usesSelector } = require('./selector-parts.cjs');

const component = (name, template, bodyText) => ({ name, linkFacts: { template, bodyText } });
const COMPONENTS = [
  component('card', '<x-card-header></x-card-header><div [xTooltip]="t"></div>', 'class Card { header = HeaderComponent; }'),
  component('list', '<x-item *xRowFor="let r of rows"></x-item><x-item-group/>', 'class List { group?: ItemGroupComponent; }'),
  component('form', '<input xField name="a"><x-button\n  (click)="go()">Go</x-button>', 'class Form { HeaderComponentLike = 1; }'),
  component('empty', null, ''),
  component('menu', '<ng-template xMenuItem></ng-template><x-item>', 'class Menu { a = $Weird; }'),
];
const CHILDREN = [
  { selector: 'x-card-header', className: 'HeaderComponent' },
  { selector: '[xTooltip]', className: 'TooltipDirective' },
  { selector: 'x-item', className: 'ItemComponent' },
  { selector: 'x-item-group', className: 'ItemGroupComponent' },
  { selector: '[xRowFor]', className: 'RowForDirective' },
  { selector: 'input[xField], textarea[xField]', className: 'FieldDirective' },
  { selector: 'x-button', className: 'ButtonComponent' },
  { selector: 'ng-template[xMenuItem]', className: 'MenuItemDirective' },
  { selector: 'x-missing', className: '$Weird' },
];

/** The links of a test of every component (the way link-parents.cjs worked before the index). */
function linksOfEveryComponent(child) {
  const patterns = selectorPatterns(child.selector);
  const namePattern = new RegExp(`\\b${child.className.replace(/\$/g, '\\$')}\\b`);
  return COMPONENTS.flatMap((parent) => {
    if (usesSelector(parent.linkFacts.template, patterns)) return [`${parent.name}:template`];
    return namePattern.test(parent.linkFacts.bodyText) ? [`${parent.name}:code`] : [];
  });
}

/** The links with the index (the way link-parents.cjs works now). */
function linksWithIndex(index, child) {
  const patterns = selectorPatterns(child.selector);
  return index.candidates(patterns, child.className).flatMap((parent) => {
    if (usesSelector(parent.linkFacts.template, patterns)) return [`${parent.name}:template`];
    return index.isNamed(parent, child.className) ? [`${parent.name}:code`] : [];
  });
}

test('the index finds the same links as a test of every component, in the same order', () => {
  const index = createUseIndex(COMPONENTS);
  CHILDREN.forEach((child) => assert.deepStrictEqual(linksWithIndex(index, child), linksOfEveryComponent(child), child.selector));
});

test('a tag or name that is only part of a longer word is not a link', () => {
  const index = createUseIndex(COMPONENTS);
  assert.deepStrictEqual(linksWithIndex(index, { selector: 'x-card', className: 'Car' }), []);
  assert.deepStrictEqual(linksWithIndex(index, { selector: 'x-item', className: 'ItemComponent' }), ['list:template', 'menu:template']);
  assert.deepStrictEqual(linksWithIndex(index, CHILDREN[0]), ['card:template']);
});
