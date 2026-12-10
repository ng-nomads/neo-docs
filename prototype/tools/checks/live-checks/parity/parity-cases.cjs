/**
 * The parity cases: each one is a Storybook Playground story and the same neo-docs entry, with
 * the steps to drive in both and the parts whose computed colours must be the same.
 * A step is [name, action, selector]. Actions are in parity-steps.cjs.
 * `args` overrides the story's own initial args (Storybook URL args and neo-docs input values).
 * `formValue` is the value of the story's FormControl (Storybook templates set it in code).
 */
const { PREFIX } = require('../library-names.cjs');
const STORY = (name) => `enterprise-components-${name}--playground`;

/** A Material form field: fill, hover and focus layers, label, text, underline. */
const FIELD_COLOURS = [
  ['field fill', '.mdc-text-field', ['backgroundColor']],
  ['state layer', '.mat-mdc-form-field-focus-overlay', ['opacity', 'backgroundColor']],
  ['label', '.mdc-floating-label', ['color']],
  ['text', '.mat-mdc-input-element', ['color', 'caretColor']],
  ['underline', '.mdc-line-ripple::after', ['borderBottomColor', 'opacity']],
];

/** The read view of a READ_WRITE or READ_ONLY field (acme-field-view). */
const READ_VIEW_COLOURS = [
  ['read view', `${PREFIX}-field-view`, ['color', 'backgroundColor', 'cursor']],
  ['read view box', `${PREFIX}-field-view > *`, ['backgroundColor', 'borderBottomColor', 'color']],
  ['read view hover', `${PREFIX}-field-view > *::before`, ['backgroundColor', 'opacity']],
];

const BUTTON_COLOURS = [
  ['button', 'button', ['backgroundColor', 'color', 'boxShadow', 'outlineStyle']],
  ['state layer', '.mat-mdc-button-persistent-ripple::before', ['backgroundColor', 'opacity']],
  ['focus ring', '.mat-focus-indicator::before', ['borderColor', 'display']],
];

const TOGGLE_COLOURS = (control) => [
  ['control', control, ['backgroundColor', 'borderColor', 'color']],
  ['state layer', '.mdc-checkbox__ripple, .mdc-switch__ripple::after', ['backgroundColor', 'opacity']],
  ['label', 'label', ['color']],
];

const TEXT_FIELD_STEPS = (input) => [
  ['rest', 'rest'], ['hover', 'hover', 'mat-form-field'], ['click into edit', 'click', input],
  ['type', 'type', input], ['blur', 'blur', input],
];

const CASES = [
  {
    name: `${PREFIX}-text-input WRITE_ONLY`, entry: `${PREFIX}-text-input`, story: STORY('input-text-input'),
    args: { mode: 'WRITE_ONLY' }, formValue: 'Ada', colours: FIELD_COLOURS, steps: TEXT_FIELD_STEPS('input[matInput]'),
  },
  {
    name: `${PREFIX}-text-input READ_WRITE`, entry: `${PREFIX}-text-input`, story: STORY('input-text-input'),
    args: { mode: 'READ_WRITE' }, formValue: 'Ada', colours: [...READ_VIEW_COLOURS, ...FIELD_COLOURS],
    steps: [['rest', 'rest'], ['hover', 'hover', `${PREFIX}-field-view`], ['click into edit', 'click', `${PREFIX}-field-view`],
      ['type', 'type', 'input[matInput]'], ['blur', 'blur', 'input[matInput]']],
  },
  {
    name: `${PREFIX}-text-input READ_ONLY`, entry: `${PREFIX}-text-input`, story: STORY('input-text-input'),
    args: { mode: 'READ_ONLY' }, formValue: 'Ada', colours: READ_VIEW_COLOURS,
    steps: [['rest', 'rest'], ['hover', 'hover', `${PREFIX}-field-view`], ['click', 'click', `${PREFIX}-field-view`], ['leave', 'rest']],
  },
  {
    name: `${PREFIX}-button`, entry: `${PREFIX}-button`, story: STORY('buttons-button'), colours: BUTTON_COLOURS,
    steps: [['rest', 'rest'], ['hover', 'hover', 'button'], ['focus', 'focus', 'button'], ['press', 'press', 'button'],
      ['click', 'release', 'button'], ['blur', 'blur', 'button']],
  },
  {
    name: `${PREFIX}-checkbox`, entry: `${PREFIX}-checkbox`, story: STORY('input-checkbox-checkbox'), colours: TOGGLE_COLOURS('.mdc-checkbox__background'),
    steps: [['rest', 'rest'], ['hover', 'hover', '.mdc-checkbox'], ['click', 'click', '.mdc-checkbox'], ['blur', 'blur', 'input']],
  },
  {
    name: `${PREFIX}-slide-toggle`, entry: `${PREFIX}-slide-toggle`, story: STORY('general-slidetoggle'), colours: TOGGLE_COLOURS('.mdc-switch__track::after'),
    steps: [['rest', 'rest'], ['hover', 'hover', 'button[role="switch"]'], ['click', 'click', 'button[role="switch"]'], ['blur', 'blur', 'button[role="switch"]']],
  },
  {
    name: `${PREFIX}-textarea-input`, entry: `${PREFIX}-textarea-input`, story: STORY('input-textarea-input'),
    formValue: '', colours: FIELD_COLOURS, steps: TEXT_FIELD_STEPS('textarea'),
  },
];

module.exports = { CASES };
