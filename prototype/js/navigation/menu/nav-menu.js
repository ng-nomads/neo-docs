// @ts-check
/*
 * The header menu "Components" (a disclosure button and its panel). Wide screens: the groups and
 * the entries of the selected group side by side; pointing at a group selects it. Narrow screens:
 * one side at a time, and the panel covers the page under the header; a top row switches to the
 * Guides part (sheet-guides.js) or opens the Dashboard.
 * Keys: Up and Down move over the groups (and select them) or over the entries; Right goes to the
 * entries, Left back to the groups; Esc closes and gives the focus back to the button.
 */
import { $, closest } from '../../core/dom.js';
import { BY_ID, state } from '../../core/library-state.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';
import { EXAMPLES_KEY, topKeyOf } from '../model/nav-model.js';
import { onPanelKey } from './nav-keys.js';
import { MENU, links, panel, selectGroup, selectedTab, setStep, trigger } from './menu-parts.js';
import { groupTabs, panelHtml, sheetSwitchHtml } from './nav-panel.js';
import { isGuideScreen, selectSheetGuideGroup, showSheetGuides } from './sheet-guides.js';

export const NARROW = matchMedia('(max-width: 900px)');

/** The group of the open page: the top group of the entry, or Examples on a pattern page. */
function currentKey() {
  if (state.view === 'pattern') return EXAMPLES_KEY;
  const entry = BY_ID.get(state.id);
  return entry ? topKeyOf(entry) : (groupTabs()[0] || { key: '' }).key;
}

/** The scrim under the panel, and the icon of the narrow button: "menu" when closed, "close" when open. */
function setOpenLook(isOpen) {
  $('#navScrim').hidden = !isOpen;
  $('.top-link-icon', trigger()).textContent = isOpen ? 'close' : 'menu';
}


/**
 * Opens the menu at a group (the group of the open page by default).
 *
 * @param {string} [key]
 * @returns {void}
 */
export function openNavMenu(key = currentKey()) {
  MENU.key = key;
  panel().innerHTML = sheetSwitchHtml('components') + panelHtml(key);
  setStep(NARROW.matches && key ? 'items' : 'groups');
  setOpenLook(true);
  showPopup({ trigger: trigger(), panel: panel(), onKey: onPanelKey, onClose: () => setOpenLook(false) }, 'none');
  if (NARROW.matches && isGuideScreen()) { showSheetGuides(panel(), setStep); return; }
  const target = NARROW.matches ? links().find((link) => link.hasAttribute('aria-current')) || links()[0] : selectedTab();
  if (target) target.focus({ preventScroll: true });
  if (target && NARROW.matches) target.scrollIntoView({ block: 'center' });
}

/**
 * Draws the open menu again with new library data or a new quality state. A closed menu draws on open.
 *
 * @returns {void}
 */
export function refreshNavigation() {
  if (!isPopupOpen(trigger())) return;
  const key = MENU.key;
  MENU.key = '';
  selectGroup(key);
}

/** Shows the Components part of the narrow sheet again, at its groups. */
function showComponents() {
  panel().innerHTML = sheetSwitchHtml('components') + panelHtml(MENU.key);
  setStep('groups');
  selectedTab()?.focus();
}

function onPanelClick(event) {
  const target = event.target;
  const sheet = closest(target, '[data-sheet]');
  if (sheet) { if (sheet.dataset.sheet === 'guides') showSheetGuides(panel(), setStep); else showComponents(); return; }
  const tab = closest(target, '.nav-tab');
  if (tab && tab.dataset.guideGroup) { selectSheetGuideGroup(panel(), tab.dataset.guideGroup); setStep('items'); links()[0]?.focus(); return; }
  if (tab) { selectGroup(tab.dataset.group); setStep('items'); if (NARROW.matches) links()[0]?.focus(); return; }
  if (closest(target, '[data-act="nav-back"], [data-act="guide-back"]')) { setStep('groups'); selectedTab()?.focus(); return; }
  const browse = closest(target, '[data-browse]');
  if (browse) { closePopup(); MENU.browse(browse.dataset.browse); return; }
  const link = closest(target, 'a.nav-link');
  if (!link) return;
  const isPlain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  closePopup();
  if (isPlain && link.dataset.id) { event.preventDefault(); MENU.go(link.dataset.id); }
}

/**
 * Makes the header menu work.
 *
 * @param {(id: string) => void} go Opens a component page in the open view.
 * @param {(key: string) => void} browse Opens the search with a group filter.
 * @returns {void}
 */
export function bindNavMenu(go, browse) {
  MENU.go = go;
  MENU.browse = browse;
  trigger().addEventListener('click', () => (isPopupOpen(trigger()) ? closePopup() : openNavMenu()));
  trigger().addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && !isPopupOpen(trigger())) { event.preventDefault(); openNavMenu(); }
  });
  panel().addEventListener('click', onPanelClick);
  panel().addEventListener('pointerover', (event) => {
    const tab = closest(event.target, '.nav-tab');
    if (tab && !NARROW.matches && event.pointerType === 'mouse') selectGroup(tab.dataset.group);
  });
  NARROW.addEventListener('change', () => closePopup());
}
