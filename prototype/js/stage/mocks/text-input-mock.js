// @ts-check
/* A faithful HTML mock of acme-text-input: read view, field, help, icons, error and counter. */
import { esc } from '../../core/dom.js';
import { mockState, PRESETS } from './presets.js';

function readViewHtml(value, mode, state) {
  const shown = mode === 'PRIVATE' ? '••••••••' : state.value || '–';
  const editable = mode === 'READ_WRITE' ? `role="button" tabindex="0" data-act="edit" aria-label="Edit ${esc(value.label)}"` : '';
  return `<div class="m3-read" data-part="field" ${editable}>
      <div class="rl" data-part="label">${esc(value.label)}</div><div class="rv" data-part="input">${esc(shown)}</div><div class="m3-sub" data-part="sub"></div></div>`;
}

function helpHtml(value, state) {
  if (value.isBusy) return '<span class="help" aria-label="Loading"><span class="spin" data-part="help"></span></span>';
  if (!value.help) return '';
  const popup = state.helpOpen ? `<span class="help-pop" role="tooltip">${esc(value.help)}</span>` : '';
  return `<button class="help" data-act="help" aria-label="Show help" aria-expanded="${!!state.helpOpen}"><span class="ms" data-part="help">info</span>${popup}</button>`;
}

function endIconHtml(value, isInvalid) {
  if (isInvalid) return '<span class="ms err-ic" data-part="icons" aria-hidden="true">error</span>';
  if (!value.endIcon) return '';
  return `<button class="end-ic" data-part="icons" data-act="end" aria-label="${esc(value.endIcon)}"><span class="ms">${esc(value.endIcon)}</span></button>`;
}

/**
 * Makes the HTML of the text input mock.
 *
 * @param {Entry} entry The component.
 * @param {Record<string, any>} value The input values. Any: the types depend on the component.
 * @param {import('./project-content.js').Projected} projected The content sorted by slot.
 * @returns {string} The HTML.
 */
export function textInputMock(entry, value, projected) {
  const preset = PRESETS[entry.id];
  const state = mockState[entry.id] || (mockState[entry.id] = { value: preset.typed, baseline: preset.typed });
  const mode = value.mode || 'WRITE_ONLY';
  const isReadView = ['READ_ONLY', 'PROTECTED', 'PRIVATE'].includes(mode) || (mode === 'READ_WRITE' && !state.editing);
  if (isReadView) return readViewHtml(value, mode, state);
  const isInvalid = value.required && !state.value;
  const isFloating = state.focus || state.value || value.placeholder;
  const errorText = (projected.slots['acme-error'] || [])[0] || 'This field is required';
  const classes = ['m3-field', value.label && 'has-label', isFloating && 'is-float', state.focus && 'is-focus', isInvalid && 'is-error', value.disabled && 'is-disabled', value.startIcon && 'has-start'].filter(Boolean).join(' ');
  const label = value.label ? `<label for="tf-${entry.id}" data-part="label">${esc(value.label)}${value.required ? '<span class="req" aria-hidden="true">*</span>' : ''}</label>` : '';
  const counter = value.max ? `<span class="counter" data-part="counter">${state.value.length} / ${value.max}</span>` : '';
  return `<div class="m3-tf">${helpHtml(value, state)}<div class="col">
    <div class="${classes}" data-part="field">
      ${value.startIcon ? `<span class="ms" data-part="icons-start" aria-hidden="true">${esc(value.startIcon)}</span>` : ''}
      <div class="box">${label}
        <input id="tf-${entry.id}" data-part="input" value="${esc(state.value)}" placeholder="${esc(isFloating ? value.placeholder : '')}" ${value.max ? `maxlength="${value.max}"` : ''} ${value.disabled ? 'disabled' : ''} aria-invalid="${isInvalid}"></div>
      ${endIconHtml(value, isInvalid)}
    </div>
    <div class="m3-sub" data-part="sub">${isInvalid ? `<span class="err" role="alert">${esc(errorText)}</span>` : '<span></span>'}${counter}</div>
  </div></div>`;
}
