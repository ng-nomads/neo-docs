// @ts-check
/*
 * The filter row at the top of the search: one menu button per facet ("Kind", "Group: Input",
 * "Access: 2") and "Clear filters". Each menu has check items with the count of matches; the menu
 * stays open while a person checks more items. Space or Enter checks an item, Esc closes the menu.
 */
import { $, $$, closest, esc } from '../../core/dom.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';
import { appliedValues, chosen, chosenCount, optionCounts, resetFacets, shownFacets, toggleValue } from './search-facets.js';

/** @typedef {import('./search-facets.js').Facet} Facet */

/** The button text: the facet label, then the one chosen value or the number of chosen values. */
function buttonText(facet) {
  const values = [...appliedValues(facet)];
  if (!values.length) return esc(facet.label);
  if (values.length > 1) return `${esc(facet.label)}: <b>${values.length}</b>`;
  const option = facet.options().find((one) => one.value === values[0]);
  return `${esc(facet.label)}: <b>${esc(option ? option.label : values[0])}</b>`;
}

function menuHtml(facet, entries) {
  const counts = optionCounts(facet, entries);
  const values = appliedValues(facet);
  const rows = facet.options().map((option) => {
    const isChecked = values.has(option.value);
    const count = counts.get(option.value) || 0;
    return `<button type="button" role="menuitemcheckbox" class="facet-option" data-option data-facet="${facet.id}" data-value="${esc(option.value)}"
      aria-checked="${isChecked}"${count || isChecked ? '' : ' aria-disabled="true"'} tabindex="-1">
      <span class="ms facet-check" aria-hidden="true">${isChecked ? 'check_box' : 'check_box_outline_blank'}</span>
      <span class="facet-label">${esc(option.label)}</span><span class="facet-count">${count}</span></button>`;
  }).join('');
  return `<div class="facet-menu" id="facet-menu-${facet.id}" role="menu" aria-label="${esc(facet.label)}" hidden>${rows}</div>`;
}

/**
 * Draws the filter row.
 *
 * @param {Entry[]} entries The entries that match the query, before the facets.
 * @returns {string} HTML.
 */
export function facetBarHtml(entries) {
  const buttons = shownFacets().map((facet) => {
    const isActive = chosen.get(facet.id).size > 0;
    return `<span class="facet">
      <button type="button" class="facet-btn${isActive ? ' is-active' : ''}" id="facet-${facet.id}" data-facet-open="${facet.id}"
        aria-haspopup="menu" aria-expanded="false" aria-controls="facet-menu-${facet.id}">${buttonText(facet)}<span class="ms" aria-hidden="true">expand_more</span></button>
      ${menuHtml(facet, entries)}</span>`;
  }).join('');
  const clear = chosenCount() ? '<button type="button" class="text-btn facet-clear" data-act="clear-facets">Clear filters</button>' : '';
  return buttons + clear;
}

/**
 * Makes the filter row work. The row is drawn again after each change; the open menu stays open.
 *
 * @param {HTMLElement} bar
 * @param {() => void} onChange Draws the results and the row again.
 * @returns {void}
 */
export function bindFacetBar(bar, onChange) {
  const openMenu = (facetId, focusValue) => {
    const trigger = $(`#facet-${facetId}`, bar);
    showPopup({ trigger, panel: $(`#facet-menu-${facetId}`, bar) }, 'none');
    const options = $$(`#facet-menu-${facetId} [data-option]`, bar);
    const target = options.find((option) => option.dataset.value === focusValue) || options.find((option) => option.getAttribute('aria-checked') === 'true') || options[0];
    if (target) target.focus();
  };
  bar.addEventListener('click', (event) => {
    const target = event.target;
    const opener = closest(target, '[data-facet-open]');
    if (opener) { if (isPopupOpen(opener)) closePopup(); else openMenu(opener.dataset.facetOpen); return; }
    const option = closest(target, '.facet-option');
    if (option && option.getAttribute('aria-disabled') !== 'true') {
      toggleValue(option.dataset.facet, option.dataset.value);
      closePopup();
      onChange();
      openMenu(option.dataset.facet, option.dataset.value);
      return;
    }
    if (closest(target, '[data-act="clear-facets"]')) { resetFacets(); onChange(); $('#searchInput').focus(); }
  });
  bar.addEventListener('keydown', (event) => {
    const opener = closest(event.target, '[data-facet-open]');
    if (opener && event.key === 'ArrowDown') { event.preventDefault(); openMenu(opener.dataset.facetOpen); }
  });
}
