// @ts-check
/*
 * The keys of the open header menu: Up, Down, Home and End on the groups and the entries, Right
 * into the entries, Left back to the groups.
 */
import { moveFocus } from '../../core/popup/popup.js';
import { links, panel, selectGroup, selectedTab, setStep, tabs } from './menu-parts.js';
import { selectSheetGuideGroup } from './sheet-guides.js';

function onTabKey(event) {
  if (/^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
    event.preventDefault();
    moveFocus(tabs(), event.key);
    const focused = /** @type {HTMLElement} */ (document.activeElement);
    if (focused.dataset.guideGroup) selectSheetGuideGroup(panel(), focused.dataset.guideGroup); else selectGroup(focused.dataset.group);
    return true;
  }
  if (event.key === 'ArrowRight' && links().length) { event.preventDefault(); setStep('items'); links()[0].focus(); return true; }
  return false;
}

function onLinkKey(event) {
  if (event.key === 'ArrowLeft') { event.preventDefault(); setStep('groups'); selectedTab()?.focus(); return true; }
  if (moveFocus(links(), event.key)) { event.preventDefault(); return true; }
  return false;
}

/** The key handler of the open panel: the tab list and the entry links move on their own. */
export function onPanelKey(event) {
  const target = event.target;
  if (target.matches('.nav-tab')) return onTabKey(event);
  if (target.matches('.nav-items .nav-link')) return onLinkKey(event);
  return false;
}
