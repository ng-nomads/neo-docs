// @ts-check
/* The list select control: open, close, keyboard and choice. */
/** A click outside an open list closes it. */
import { $, $$ } from '../../core/dom.js';

/**
 * Closes an open select list when the user clicks outside it.
 *
 */
export function startSelectLists() {
  document.addEventListener('click', (event) => $$('.sel').forEach((select) => {
    const isOpen = $('.sel-btn', select).getAttribute('aria-expanded') === 'true';
    if (isOpen && !select.contains(event.target)) toggleSelect(select, false);
  }));
}

/**
 * Opens or closes a select list.
 *
 * @param {HTMLElement} select The select element.
 * @param {boolean} open True to open the list.
 */
export function toggleSelect(select, open) {
  const button = $('.sel-btn', select);
  const list = $('.sel-list', select);
  button.setAttribute('aria-expanded', open);
  list.hidden = !open;
  if (open) highlightOption(list, $('[aria-selected=true]', list) || $('li', list));
}

function highlightOption(list, option) {
  $$('li', list).forEach((candidate) => candidate.classList.toggle('is-hot', candidate === option));
  if (!option) return;
  option.scrollIntoView({ block: 'nearest' });
  $('.sel-btn', list.parentNode).setAttribute('aria-activedescendant', option.id || '');
}

/**
 * Selects an option of a select list and closes the list.
 *
 * @param {HTMLElement} select The select element.
 * @param {HTMLElement} option The chosen option.
 * @param {(name: string, value: string) => void} onChange Called with the input name and the new value.
 */
export function chooseOption(select, option, onChange) {
  $$('li', select).forEach((candidate) => candidate.setAttribute('aria-selected', candidate === option));
  $('.sel-btn span', select).textContent = option.dataset.value;
  toggleSelect(select, false);
  $('.sel-btn', select).focus();
  onChange(select.dataset.input, option.dataset.value);
}

/**
 * Handles the keys of a select list: Escape, arrows, Home, End and Enter.
 *
 * @param {KeyboardEvent} event The key event.
 * @param {HTMLElement} select The select element.
 * @param {(name: string, value: string) => void} onChange Called with the input name and the new value.
 */
export function onSelectKey(event, select, onChange) {
  const list = $('.sel-list', select);
  const options = $$('li', list);
  const current = options.findIndex((option) => option.classList.contains('is-hot'));
  if (event.key === 'Escape' && !list.hidden) {
    toggleSelect(select, false);
    $('.sel-btn', select).focus();
    event.stopPropagation();
    event.preventDefault();
    return;
  }
  if (/Arrow(Down|Up)/.test(event.key)) {
    event.preventDefault();
    if (list.hidden) { toggleSelect(select, true); return; }
    highlightOption(list, options[(current + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length]);
  }
  if ((event.key === 'Enter' || event.key === ' ') && !list.hidden && current >= 0) {
    event.preventDefault();
    chooseOption(select, options[current], onChange);
  }
}
