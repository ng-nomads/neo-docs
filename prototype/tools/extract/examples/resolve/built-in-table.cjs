/*
 * Angular built-ins that an example template can use, with the import each one needs.
 * Matched with the same selector matcher as the library. Control flow (@if, @for, @switch, @defer,
 * @let) needs no import, so it is not here.
 */
const FORMS = '@angular/forms';
const COMMON = '@angular/common';

const directive = (selector, name, from) => ({ selector, name, from });

const BUILT_IN_DIRECTIVES = [
  ...['[formControl]', '[formControlName]', '[formGroup]', '[formGroupName]', '[formArrayName]', '[formArray]']
    .map((selector) => directive(selector, 'ReactiveFormsModule', FORMS)),
  directive('[ngModel]', 'FormsModule', FORMS),
  directive('[ngModelGroup]', 'FormsModule', FORMS),
  directive('[ngIf]', 'NgIf', COMMON),
  directive('[ngFor][ngForOf]', 'NgForOf', COMMON),
  directive('[ngClass]', 'NgClass', COMMON),
  directive('[ngStyle]', 'NgStyle', COMMON),
  directive('[ngTemplateOutlet]', 'NgTemplateOutlet', COMMON),
  directive('[ngComponentOutlet]', 'NgComponentOutlet', COMMON),
  directive('[ngSwitch]', 'NgSwitch', COMMON),
  directive('[ngSwitchCase]', 'NgSwitchCase', COMMON),
  directive('[ngSwitchDefault]', 'NgSwitchDefault', COMMON),
  directive('[ngPlural]', 'NgPlural', COMMON),
  directive('[ngPluralCase]', 'NgPluralCase', COMMON),
];

const BUILT_IN_PIPES = Object.entries({
  async: 'AsyncPipe',
  date: 'DatePipe',
  json: 'JsonPipe',
  uppercase: 'UpperCasePipe',
  lowercase: 'LowerCasePipe',
  titlecase: 'TitleCasePipe',
  currency: 'CurrencyPipe',
  number: 'DecimalPipe',
  percent: 'PercentPipe',
  slice: 'SlicePipe',
  keyvalue: 'KeyValuePipe',
  i18nPlural: 'I18nPluralPipe',
  i18nSelect: 'I18nSelectPipe',
}).map(([pipeName, name]) => ({ pipeName, name, from: COMMON }));

/** Packages whose exports the code of a `ts example` block can use without an import line. First one wins. */
const CODE_PACKAGES = ['@angular/core', '@angular/forms', '@angular/common', '@angular/common/http', '@angular/core/rxjs-interop', 'rxjs'];

module.exports = { BUILT_IN_DIRECTIVES, BUILT_IN_PIPES, CODE_PACKAGES };
