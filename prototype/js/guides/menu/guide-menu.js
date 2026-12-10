// @ts-check
/*
 * The header menu "Guides" (a disclosure button and its panel), next to "Components". It opens at
 * the group of the open guide. Pointing at a group selects it. Keys as in the Components menu:
 * Up and Down move over the groups and select them, Right goes into the guides, Left back, Enter
 * opens, Esc closes and gives the focus back to the button. On narrow screens the button is hidden:
 * the menu sheet has a Guides part (navigation/menu/sheet-guides.js).
 * The guide index loads when the menu opens the first time (guide-load.js).
 */
import { localHash } from '../../core/site-scope.js';
import { $, $$, closest } from '../../core/dom.js';
import { closePopup, isPopupOpen, moveFocus, showPopup } from '../../core/popup/popup.js';
import { NARROW } from '../../navigation/menu/nav-menu.js';
import { loadGuides } from '../guide-load.js';
import { readGuideHash } from '../guide-model.js';
import { startKey } from '../guide-tree.js';
import { hasGuides } from '../guide-route.js';
import { guideItemsHtml, guidePanelHtml, guidePanelStatusHtml } from './guide-panel.js';

/** @typedef {import('../guide-load.js').GuideIndex} GuideIndex */

const MENU = { label: '', index: /** @type {GuideIndex | null} */ (null) };

const panel = () => $('#guidePanel');
const trigger = () => $('#guidesOpen');
const tabs = () => $$('.nav-tab', panel());
const links = () => $$('.nav-items [data-option]', panel());

/** The guide on screen, or ''. */
function openSlug() {
  const route = readGuideHash(localHash());
  return route && route.view === 'page' ? route.slug : '';
}


function selectGroup(label) {
  if (!MENU.index || label === MENU.label) return;
  MENU.label = label;
  tabs().forEach((tab) => {
    const isSelected = tab.dataset.guideGroup === label;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    if (isSelected) $('#guideItems').setAttribute('aria-labelledby', tab.id);
  });
  $('#guideItems').innerHTML = guideItemsHtml(MENU.index, label, openSlug());
}

const selectedTab = () => tabs().find((tab) => tab.getAttribute('aria-selected') === 'true');

/** The keys of the open panel: the tab list and the guide links move on their own. */
function onPanelKey(event) {
  const target = event.target;
  if (target.matches('.nav-tab')) {
    if (/^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
      event.preventDefault();
      moveFocus(tabs(), event.key);
      selectGroup(/** @type {HTMLElement} */ (document.activeElement).dataset.guideGroup);
      return true;
    }
    if (event.key === 'ArrowRight' && links().length) { event.preventDefault(); links()[0].focus(); return true; }
    return false;
  }
  if (!target.matches('.nav-items [data-option]')) return false;
  if (event.key === 'ArrowLeft') { event.preventDefault(); selectedTab()?.focus(); return true; }
  if (moveFocus(links(), event.key)) { event.preventDefault(); return true; }
  return false;
}

/** Fills the open panel with the groups, at the group of the open guide. */
function fillPanel(index) {
  MENU.index = index;
  MENU.label = startKey(index, openSlug());
  panel().innerHTML = guidePanelHtml(index, MENU.label, openSlug());
  $('.nav-items [aria-current]', panel())?.scrollIntoView({ block: 'nearest' });
  if (document.activeElement === trigger() || !document.activeElement || document.activeElement === document.body) selectedTab()?.focus({ preventScroll: true });
}

/**
 * Opens the menu. The first time, the guide index loads first.
 *
 * @returns {void}
 */
export function openGuideMenu() {
  panel().innerHTML = guidePanelStatusHtml('Loading the guides.');
  $('#navScrim').hidden = false;
  showPopup({ trigger: trigger(), panel: panel(), onKey: onPanelKey, onClose: () => { MENU.label = ''; $('#navScrim').hidden = true; } }, 'none');
  loadGuides().then((index) => { if (isPopupOpen(trigger())) fillPanel(index); })
    .catch((error) => { if (isPopupOpen(trigger())) panel().innerHTML = guidePanelStatusHtml(`${error.message} Close the menu and try again.`); });
}

function onPanelClick(event) {
  const tab = closest(event.target, '.nav-tab');
  if (tab) { selectGroup(tab.dataset.guideGroup); links()[0]?.focus(); return; }
  if (closest(event.target, 'a')) closePopup();
}

/**
 * Makes the Guides menu work, or removes the button when the site has no guides.
 *
 * @returns {void}
 */
export function bindGuideMenu() {
  if (!hasGuides()) { trigger()?.remove(); return; }
  trigger().hidden = false;
  trigger().addEventListener('click', () => (isPopupOpen(trigger()) ? closePopup() : openGuideMenu()));
  trigger().addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && !isPopupOpen(trigger())) { event.preventDefault(); openGuideMenu(); }
  });
  panel().addEventListener('click', onPanelClick);
  panel().addEventListener('pointerover', (event) => {
    const tab = closest(event.target, '.nav-tab');
    if (tab && event.pointerType === 'mouse') selectGroup(tab.dataset.guideGroup);
  });
  NARROW.addEventListener('change', () => { if (isPopupOpen(trigger())) closePopup(); });
}
