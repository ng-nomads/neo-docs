// @ts-check
/* HTML of the option controls: a group of option buttons and a select list. */
import { esc } from '../../core/dom.js';
import { parseDefault } from '../../core/library-state.js';

let selectCount = 0;

/**
 * Makes the HTML of a group of option buttons.
 *
 * @param {Input} input The input.
 * @param {unknown} value The current value.
 * @param {string} labelId The id of the label element.
 * @returns {string} The HTML.
 */
export function choiceHtml(input, value, labelId) {
  const buttons = input.options.map((option) => `<button role="radio" aria-checked="${option === value}" tabindex="${option === value ? 0 : -1}" data-input="${esc(input.name)}" data-value="${esc(option)}">${esc(option)}</button>`);
  return `<div class="minis" role="radiogroup" aria-labelledby="${labelId}">${buttons.join('')}</div>`;
}

/**
 * Makes the HTML of a select list.
 *
 * @param {Input} input The input.
 * @param {unknown} value The current value.
 * @param {string} labelId The id of the label element.
 * @returns {string} The HTML.
 */
export function selectHtml(input, value, labelId) {
  const listId = `sel${++selectCount}`;
  const options = input.options.map((option, index) => `<li role="option" id="${listId}-o${index}" aria-selected="${option === value}" data-value="${esc(option)}">${esc(option)}${option === parseDefault(input) ? '<span class="ctl-label">default</span>' : ''}</li>`);
  return `<div class="sel" data-input="${esc(input.name)}">
      <button class="sel-btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${labelId} ${listId}-v" aria-controls="${listId}">
        <span id="${listId}-v">${esc(value || 'Not set')}</span><span class="ms" aria-hidden="true">expand_more</span></button>
      <ul class="sel-list" id="${listId}" role="listbox" aria-labelledby="${labelId}" hidden>${options.join('')}</ul></div>`;
}
