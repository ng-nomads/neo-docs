#!/usr/bin/env node
/*
 * Proves the import resolver: attribute and complex selectors, pipes, forms, ng-template with let-
 * and #refs, unknown selectors and identifiers, classes that are not exported, explicit imports.
 * Uses the Angular compiler and TypeScript of the library repo (read-only); the library is a fixture.
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { loadAngularCompiler } = require('./load-angular-compiler.cjs');
const { buildSelectorIndex } = require('./selector-index.cjs');
const { createTemplateReader } = require('./read-template-usage.cjs');
const { analyzeCode } = require('./typescript-scope.cjs');
const { resolveExample } = require('./resolve-example.cjs');

const { readTrial, skipWithoutTrial } = require('../../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;
const repoRoot = readTrial().libraryRoot;
const typescript = require(path.join(repoRoot, 'node_modules/typescript'));
const PKG = 'fixture-lib';
const entry = (className, selector, kind = 'component', isPublic = true) => ({ id: selector.replace(/[^\w-]+/g, '-'), className, exportName: isPublic ? className : null, selector, kind, isPublic });
const ENTRIES = [
  entry('TextInputComponent', 'acme-text-input'),
  entry('AcmeErrorDirective', 'acme-error', 'directive'),
  entry('TooltipDirective', '[acmeTooltip]', 'directive'),
  entry('OverlayRowDirective', 'ng-template[acmeOverlayRow]', 'directive'),
  entry('ListComponent', 'acme-list'),
  entry('HiddenComponent', 'acme-hidden', 'component', false),
];
const PIPES = [{ className: 'AcmeDatePipe', exportName: 'AcmeDatePipe', isPublic: true, pipeName: 'acmeDate' }];
const LIBRARY = { packageName: PKG, exports: [...ENTRIES, ...PIPES].filter((item) => item.isPublic).map((item) => item.className).concat('InputTextMode').map((name) => ({ name, importFrom: PKG })), hiddenClasses: new Set(['HiddenComponent']) };

const { compiler } = loadAngularCompiler(repoRoot);
const index = buildSelectorIndex(compiler, { entries: ENTRIES, pipes: PIPES, packageName: PKG });
const INPUTS = { 'acme-text-input': [{ name: 'required', widget: 'switch', acceptsString: false }, { name: 'dense', widget: 'switch', acceptsString: true }] };
const reader = createTemplateReader(compiler, index, (entryId) => INPUTS[entryId] || []);

/** Resolves one example. The html block starts on md line 10, the ts block on line 20. */
function resolve(html, code) {
  const usage = reader.readTemplate(html, 'x.examples.md', 10);
  const results = code === undefined ? new Map() : analyzeCode(typescript, repoRoot, LIBRARY, [{ key: 'one', text: code, line: 20, label: 'x.examples.md' }]);
  return resolveExample(usage, results.get('one') || null, PKG);
}
const names = (result) => result.imports.map((item) => `${item.name} from ${item.from}`);
const errors = (result) => result.problems.filter((problem) => problem.level === 'error');


test('element and attribute selectors; a complex selector matches only its element', () => {
  const result = resolve('<acme-text-input label="A" />\n<button acmeTooltip="Hi">x</button>\n<ng-template acmeOverlayRow>r</ng-template>\n<div acmeOverlayRow></div>');
  assert.deepStrictEqual(names(result), [`OverlayRowDirective from ${PKG}`, `TextInputComponent from ${PKG}`, `TooltipDirective from ${PKG}`]);
  assert.deepStrictEqual(errors(result), []);
});

test('pipes: library, Angular built-in, and an unknown pipe with its line', () => {
  const result = resolve('<p>{{ day | acmeDate }}</p>\n<p>{{ items$ | async | json }}</p>\n<p>{{ x | nope }}</p>');
  assert.deepStrictEqual(names(result), ['AsyncPipe from @angular/common', 'JsonPipe from @angular/common', `AcmeDatePipe from ${PKG}`]);
  assert.deepStrictEqual(errors(result).map((problem) => [problem.line, problem.message.split(':')[0]]), [[12, 'pipe "nope" is not known']]);
});

test('forms: formControl, formGroup + formControlName, ngModel', () => {
  const reactive = resolve('<form [formGroup]="form"><acme-text-input formControlName="name" /></form>', 'form = new FormGroup({ name: new FormControl(\'\') });');
  assert.deepStrictEqual(names(reactive), ['FormControl from @angular/forms', 'FormGroup from @angular/forms', 'ReactiveFormsModule from @angular/forms', `TextInputComponent from ${PKG}`]);
  assert.ok(reactive.imports.find((item) => item.name === 'ReactiveFormsModule').inTemplate);
  assert.ok(!reactive.imports.find((item) => item.name === 'FormGroup').inTemplate);
  assert.deepStrictEqual(names(resolve('<input [(ngModel)]="name" />')), ['FormsModule from @angular/forms']);
});

test('ng-template with let- and #ref, legacy *ngIf, control flow needs nothing', () => {
  const result = resolve('<acme-list [itemTemplate]="row" />\n<ng-template #row let-user let-i="index">{{ user.name }} {{ i }}</ng-template>\n<b *ngIf="ok">x</b>\n@if (ok) { <i>y</i> } @for (u of users; track u.id) { {{ u.name }} }');
  assert.deepStrictEqual(names(result), ['NgIf from @angular/common', `ListComponent from ${PKG}`]);
  assert.deepStrictEqual(errors(result), []);
});

test('unknown selector is an error with the md line', () => {
  const result = resolve('<div>\n  <acme-nope />\n</div>');
  assert.deepStrictEqual(errors(result).map((problem) => [problem.file, problem.line]), [['x.examples.md', 11]]);
  assert.match(errors(result)[0].message, /<acme-nope> is not a known element/);
});

test('a class that is not exported is an error, in the template and in the code', () => {
  const result = resolve('<acme-hidden />', 'ref = HiddenComponent;');
  assert.deepStrictEqual(errors(result).map((problem) => problem.message), [`HiddenComponent (<acme-hidden>) is not exported from ${PKG}`, `HiddenComponent is not exported from ${PKG}`]);
  assert.deepStrictEqual(names(result), []);
});

test('code names from Angular core, forms, http and the library; locals and globals need no import', () => {
  const code = [
    'private http = inject(HttpClient);',
    'count = signal(1);',
    'double = computed(() => this.count() * 2);',
    'users = httpResource<string[]>(() => \'/api/users\');',
    'mode = InputTextMode.READ_WRITE;',
    'today = new Date(Math.round(1));',
    'save(value: string): void { const local = value.trim(); console.log(local); }',
  ].join('\n');
  const result = resolve('<p>{{ count() }}</p>', code);
  assert.deepStrictEqual(names(result), ['HttpClient from @angular/common/http', 'httpResource from @angular/common/http', 'computed from @angular/core', 'inject from @angular/core', 'signal from @angular/core', `InputTextMode from ${PKG}`]);
  assert.deepStrictEqual(result.problems, []);
});

test('an unknown identifier is an error with its md line', () => {
  const result = resolve('<p></p>', 'a = 1;\nb = Nope.make();');
  assert.deepStrictEqual(errors(result).map((problem) => problem.line), [21]);
  assert.match(errors(result)[0].message, /unknown identifier "Nope"/);
});

test('explicit import lines win over the automatic ones, also for a template class', () => {
  const code = "import { Location } from '@angular/common';\nimport { TextInputComponent } from './my-text-input';\nlocation = inject(Location);";
  const result = resolve('<acme-text-input />', code);
  assert.deepStrictEqual(names(result), ['Location from @angular/common', 'inject from @angular/core', 'TextInputComponent from ./my-text-input']);
  assert.ok(result.imports.find((item) => item.name === 'TextInputComponent').inTemplate);
});

test('a browser global that Angular also exports gives a warning, not an import', () => {
  const result = resolve('<p></p>', 'location = inject(Location);');
  assert.deepStrictEqual(names(result), ['inject from @angular/core']);
  assert.deepStrictEqual(result.problems.map((problem) => problem.level), ['warning']);
});

test('a syntax error in the ts block is an error with its line', () => {
  const result = resolve('<p></p>', 'a = 1;\nb = = 2;');
  assert.ok(errors(result).length >= 1);
  assert.ok(errors(result).every((problem) => problem.line === 21));
});

test('a static attribute on a boolean input with no booleanAttribute gets a hint', () => {
  const result = resolve('<acme-text-input\n  required dense [required]="true" />');
  assert.deepStrictEqual(errors(result).map((problem) => [problem.line, problem.message]), [[11, 'required is a boolean input of TextInputComponent with no booleanAttribute: use [required]="true", or add `transform: booleanAttribute` to the input']]);
});
