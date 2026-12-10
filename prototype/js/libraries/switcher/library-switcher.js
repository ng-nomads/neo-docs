// @ts-check
/*
 * The library switcher (docs/MULTI-LIBRARY.md 7.1): a button after the brand, only on a site with
 * more than one library. It opens a list: "All libraries", then each library. Keys: the popup keys
 * (core/popup/): Down opens, Up and Down move, Enter opens, Esc closes. On a phone the header has
 * no room: the top row of the menu sheet has the same list (nav-panel.js puts it there). The first
 * crumb of a library page names the library and opens the switcher too.
 */
import { $, closest, esc } from '../../core/dom.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';
import { isMultiLibrary, isSitePage, libraryTitle, loadedSlug, siteRoute } from '../../core/site-scope.js';
import { switcherLabelHtml, switcherListHtml } from './switcher-html.js';

const trigger = () => /** @type {HTMLElement | null} */ (document.getElementById('libSwitchOpen'));
const list = () => /** @type {HTMLElement} */ (document.getElementById('libSwitchList'));

/**
 * The first crumb of a library page: the library title, a button that opens the switcher.
 *
 * @returns {string} HTML ('' with one library, on a site page and on the chooser of an old link).
 */
export function libraryCrumbHtml() {
  const route = siteRoute();
  if (!route || route.scope !== 'library') return '';
  return `<button type="button" class="crumb" data-act="open-switcher" title="Show the libraries">${esc(libraryTitle(loadedSlug()))}</button><span class="ms" aria-hidden="true">chevron_right</span>`;
}

/** Opens the header list over a dimmed page, like the Components and Guides menus. */
function showList(button) {
  const scrim = /** @type {HTMLElement} */ ($('#navScrim'));
  scrim.hidden = false;
  showPopup({ trigger: button, panel: list(), onClose: () => { scrim.hidden = true; } }, 'current');
}

/**
 * Opens the switcher list. On a phone (no header button) the menu sheet opens at its library row.
 *
 * @param {() => void} openSheet Opens the menu sheet.
 * @returns {void}
 */
export function openSwitcher(openSheet) {
  const button = trigger();
  if (button && button.getClientRects().length) { showList(button); return; }
  openSheet();
  const sheetButton = document.getElementById('libSheetOpen');
  if (sheetButton) toggleSheetList(sheetButton, true);
}

/**
 * Opens or closes the library list in the menu sheet (a disclosure inside the sheet popup).
 *
 * @param {HTMLElement} button
 * @param {boolean} [isOpen]
 * @returns {void}
 */
export function toggleSheetList(button, isOpen = button.getAttribute('aria-expanded') !== 'true') {
  const sheetList = document.getElementById('libSheetList');
  if (!sheetList) return;
  button.setAttribute('aria-expanded', String(isOpen));
  sheetList.hidden = !isOpen;
  const current = /** @type {HTMLElement | null} */ (sheetList.querySelector('[aria-current]') || sheetList.querySelector('a'));
  if (isOpen && current) current.focus();
}

/**
 * Draws the button and its list again for the page on screen (the label, and where each link goes).
 *
 * @returns {void}
 */
export function refreshSwitcher() {
  const button = trigger();
  if (!button) return;
  if (isPopupOpen(button)) closePopup();
  $('.lib-switch-label', button).innerHTML = switcherLabelHtml();
  list().outerHTML = switcherListHtml('libSwitchList');
  button.setAttribute('aria-label', `Library: ${isSitePage() ? 'All libraries' : libraryTitle(loadedSlug())}. Show the libraries`);
}

/**
 * Puts the switcher into the header on a site with more than one library.
 *
 * @param {() => void} openSheet Opens the menu sheet (for the phone and the library crumb).
 * @returns {void}
 */
export function startSwitcher(openSheet) {
  const holder = document.getElementById('libSwitch');
  if (!isMultiLibrary() || !holder) return;
  /** @type {HTMLElement} */ ($('.brand-lib')).hidden = true;
  holder.hidden = false;
  holder.innerHTML = `<button type="button" class="lib-switch-btn" id="libSwitchOpen" aria-haspopup="true" aria-expanded="false" aria-controls="libSwitchList">
    <span class="lib-switch-label"></span><span class="ms lib-switch-caret" aria-hidden="true">expand_more</span></button>${switcherListHtml('libSwitchList')}`;
  refreshSwitcher();
  const button = /** @type {HTMLElement} */ (trigger());
  button.addEventListener('click', () => (isPopupOpen(button) ? closePopup() : showList(button)));
  button.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && !isPopupOpen(button)) { event.preventDefault(); showList(button); }
  });
  holder.addEventListener('click', (event) => { if (closest(event.target, 'a.lib-option')) closePopup(); });
  $('#page').addEventListener('click', (event) => { if (closest(event.target, '[data-act="open-switcher"]')) openSwitcher(openSheet); });
  $('#navPanel').addEventListener('click', (event) => {
    const sheetButton = closest(event.target, '#libSheetOpen');
    if (sheetButton) toggleSheetList(sheetButton);
  });
}
