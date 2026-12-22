// @ts-check
/*
 * The state and the small helpers of the header menu: the open group, the panel parts, the group
 * selection and the step of the narrow sheet.
 */
import { $, $$ } from '../../core/dom.js';
import { itemsHtml } from './nav-panel.js';

export const MENU = { key: '', go: /** @type {(id: string) => void} */ (() => {}), browse: /** @type {(key: string) => void} */ (() => {}) };

export const panel = () => $('#navPanel');
export const trigger = () => $('#navOpen');
export const tabs = () => $$('.nav-tab', panel());
export const links = () => $$('.nav-items .nav-link', panel());

/** Selects a group: the tab state and the entries on the right. The focus does not move. */
export function selectGroup(key) {
  if (key === MENU.key || !$('#navItems')) return;
  MENU.key = key;
  tabs().forEach((tab) => {
    const isSelected = tab.dataset.group === key;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    if (isSelected) $('#navItems').setAttribute('aria-labelledby', tab.id);
  });
  $('#navItems').innerHTML = itemsHtml(key);
}

export function setStep(step) {
  panel().dataset.step = step;
}

export const selectedTab = () => tabs().find((tab) => tab.getAttribute('aria-selected') === 'true');
