// @ts-check
/*
 * The Guides part of the narrow menu sheet. On a phone the header has no Guides button, so the
 * sheet has a top row (Components, Guides, Dashboard) and this part shows the guide groups, then
 * the guides of one group with "All groups" to go back: the same steps as the Components part.
 * The guide index loads the first time the part opens.
 */
import { localHash } from '../../core/site-scope.js';
import { $, $$ } from '../../core/dom.js';
import { loadGuides } from '../../guides/guide-load.js';
import { guideOf, readGuideHash } from '../../guides/guide-model.js';
import { startKey } from '../../guides/guide-tree.js';
import { guideItemsHtml, guidePanelHtml, guidePanelStatusHtml } from '../../guides/menu/guide-panel.js';
import { sheetSwitchHtml } from './nav-panel.js';

/** @typedef {import('../../guides/guide-load.js').GuideIndex} GuideIndex */

const IDS = { tab: 'sheet-guide-tab', items: 'sheetGuideItems' };
const SHEET = { index: /** @type {GuideIndex | null} */ (null), label: '' };

/** The guide on screen, or ''. */
function openSlug() {
  const route = readGuideHash(localHash());
  return route && route.view === 'page' ? route.slug : '';
}

/**
 * Tells if the page on screen is a guide page or the guide index.
 *
 * @returns {boolean}
 */
export const isGuideScreen = () => readGuideHash(localHash()) !== null;

/**
 * Selects a guide group in the sheet: the tab state and the guides.
 *
 * @param {HTMLElement} panel
 * @param {string} label
 * @returns {void}
 */
export function selectSheetGuideGroup(panel, label) {
  if (!SHEET.index) return;
  SHEET.label = label;
  $$('.nav-tab', panel).forEach((tab) => {
    const isSelected = tab.dataset.guideGroup === label;
    tab.setAttribute('aria-selected', String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
  });
  $(`#${IDS.items}`, panel).innerHTML = guideItemsHtml(SHEET.index, label, openSlug(), IDS);
}

/**
 * Shows the Guides part in the sheet: the groups, or the guides of the open guide's group.
 *
 * @param {HTMLElement} panel
 * @param {(step: 'groups' | 'items') => void} setStep
 * @returns {Promise<void>}
 */
export async function showSheetGuides(panel, setStep) {
  panel.innerHTML = sheetSwitchHtml('guides') + guidePanelStatusHtml('Loading the guides.');
  setStep('groups');
  try {
    SHEET.index = await loadGuides();
  } catch (error) {
    panel.innerHTML = sheetSwitchHtml('guides') + guidePanelStatusHtml(`${error.message} Close the menu and try again.`);
    return;
  }
  const guide = guideOf(SHEET.index, openSlug());
  SHEET.label = startKey(SHEET.index, openSlug());
  panel.innerHTML = sheetSwitchHtml('guides') + guidePanelHtml(SHEET.index, SHEET.label, openSlug(), IDS);
  setStep(guide ? 'items' : 'groups');
  const target = /** @type {HTMLElement | null} */ (panel.querySelector(guide ? '.nav-items [aria-current]' : '.nav-tab[aria-selected="true"]'));
  if (target) target.focus({ preventScroll: true });
}
