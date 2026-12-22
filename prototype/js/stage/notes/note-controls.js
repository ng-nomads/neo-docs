// @ts-check
/* Live controls for one input: switch, segmented choice, list select, number, text or JSON. */
import { $$, esc } from '../../core/dom.js';
import { inputKind } from '../../core/library-state.js';
import { inputOf } from './anatomy-groups.js';
import { choiceHtml, selectHtml } from './option-controls.js';
import { chooseOption, onSelectKey, toggleSelect } from './select-list.js';

export { choiceHtml, selectHtml };

/** The widget of an input: the extractor's `widget` (from the type), else one from the control kind. */
function widgetOf(input) {
  if (input.widget) return input.widget;
  const kind = inputKind(input);
  if (kind === 'boolean') return 'switch';
  if (kind === 'options') return input.options.length <= 3 && input.options.join('').length <= 22 ? 'segmented' : 'select';
  return kind;
}

/**
 * HTML for the control of `input` with the current `value`. Inputs with no control show their type (C4).
 *
 * @param {Input} input The input.
 * @param {unknown} value The current value.
 * @param {{ scope?: string }} [options] `scope` keeps the control ids unique.
 * @returns {string} The HTML.
 */
export function controlHtml(input, value, options = {}) {
  const widget = widgetOf(input);
  const id = `c-${options.scope || 'n'}-${input.name}`;
  const labelId = `${id}-l`;
  const label = `<span class="ctl-label" id="${labelId}">${esc(input.name)}</span>`;
  if (widget === 'switch') {
    return `<div class="ctl is-inline">${label}<button class="switch" role="switch" aria-checked="${!!value}" aria-labelledby="${labelId}" data-input="${esc(input.name)}"></button></div>`;
  }
  if (widget === 'segmented' && input.options) return `<div class="ctl">${label}${choiceHtml(input, value, labelId)}</div>`;
  if ((widget === 'select' || widget === 'segmented') && input.options) return `<div class="ctl">${label}${selectHtml(input, value, labelId)}</div>`;
  if (widget === 'json') {
    return `<div class="ctl">${label}<textarea class="ctl-json" rows="3" aria-labelledby="${labelId}" data-input="${esc(input.name)}" data-kind="json" spellcheck="false">${esc(JSON.stringify(value, null, 1))}</textarea></div>`;
  }
  if (widget === 'none' || widget === 'select') return `<div class="ctl">${label}<span class="ctl-none">Set in code: <code>${esc(input.type)}</code></span></div>`;
  const type = widget === 'number' ? 'number' : 'text';
  return `<div class="ctl">${label}<input type="${type}" aria-labelledby="${labelId}" data-input="${esc(input.name)}" value="${esc(value ?? '')}" spellcheck="false"></div>`;
}

/** The value of a typed control. A JSON text that does not parse keeps the last good value. */
function readTypedValue(field, input) {
  if (field.dataset.kind === 'json') {
    try {
      const parsed = JSON.parse(field.value);
      field.removeAttribute('aria-invalid');
      return { value: parsed };
    } catch {
      field.setAttribute('aria-invalid', 'true');
      return null;
    }
  }
  if (inputKind(input) === 'number') return { value: field.value === '' ? '' : Number(field.value) };
  return { value: field.value };
}

/** Options can be numbers (`1 | 2 | 3`); the control text maps back to the real option. */
function optionValue(entry, name, text) {
  const input = inputOf(entry, name);
  return input && input.options ? input.options.find((option) => String(option) === text) ?? text : text;
}

function bindControlClicks(root, onChange, onChoice) {
  root.addEventListener('click', (event) => {
    const toggle = event.target.closest('.switch');
    if (toggle) {
      const isOn = toggle.getAttribute('aria-checked') !== 'true';
      toggle.setAttribute('aria-checked', isOn);
      onChange(toggle.dataset.input, isOn);
      return;
    }
    const radio = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.minis [role=radio]'));
    if (radio) { pickRadio(radio); onChoice(radio.dataset.input, radio.dataset.value); return; }
    const button = event.target.closest('.sel-btn');
    if (button) { toggleSelect(button.closest('.sel'), button.getAttribute('aria-expanded') !== 'true'); return; }
    const option = event.target.closest('.sel-list li');
    if (option) chooseOption(option.closest('.sel'), option, onChoice);
  });
}

/**
 * Wires every control inside `root`; `onChange(name, value)` runs on each change.
 *
 * @param {HTMLElement} root The element that holds the controls.
 * @param {Entry} entry The component.
 * @param {(name: string, value: unknown) => void} onChange Called with the input name and the new value.
 */
export function bindControls(root, entry, onChange) {
  const findInput = (name) => inputOf(entry, name);
  const onChoice = (name, text) => onChange(name, optionValue(entry, name, text));
  bindControlClicks(root, onChange, onChoice);
  root.addEventListener('input', (event) => {
    const field = /** @type {HTMLInputElement} */ (event.target);
    if (!field.dataset.input || !/^(INPUT|TEXTAREA)$/.test(field.tagName)) return;
    const result = readTypedValue(field, findInput(field.dataset.input));
    if (result) onChange(field.dataset.input, result.value);
  });
  root.addEventListener('keydown', (event) => {
    const radio = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.minis [role=radio]'));
    if (radio && /Arrow(Left|Right)/.test(event.key)) {
      const all = $$('[role=radio]', radio.parentNode);
      const next = all[(all.indexOf(radio) + (event.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
      pickRadio(next);
      next.focus();
      onChoice(next.dataset.input, next.dataset.value);
      event.preventDefault();
    }
    const select = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.sel'));
    if (select) onSelectKey(event, select, onChoice);
  });
}

function pickRadio(radio) {
  $$('[role=radio]', radio.parentNode).forEach((candidate) => {
    candidate.setAttribute('aria-checked', candidate === radio);
    candidate.tabIndex = candidate === radio ? 0 : -1;
  });
}
