// @ts-check
/*
 * The breadcrumbs of a component page with a sibling switcher: "Input › Date Picker › Calendar ▾".
 * A group crumb opens the header menu at that group. The last crumb opens a short list of the
 * other entries of the same group, so a person moves to a sibling in two clicks.
 */
import { libraryHref } from '../../core/site-scope.js';
import { $, closest, esc } from '../../core/dom.js';
import { displayName } from '../../core/library-state.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';
import { groupPathOf } from '../model/group-path.js';
import { siblingsOf } from '../model/nav-model.js';
import { libraryCrumbHtml } from '../../libraries/switcher/library-switcher.js';

/**
 * The breadcrumbs of an entry, as HTML.
 *
 * @param {Entry} entry
 * @returns {string}
 */
export function crumbsHtml(entry) {
  const path = groupPathOf(entry);
  const top = path[0];
  const groups = libraryCrumbHtml() + path.map((label) => `<button type="button" class="crumb" data-crumb data-act="crumb-group" data-group="${esc(top)}"
    title="Show the ${esc(label)} group">${esc(label)}</button><span class="ms" aria-hidden="true">chevron_right</span>`).join('');
  const siblings = siblingsOf(entry);
  const name = esc(displayName(entry));
  if (siblings.length < 2) return `<nav class="crumbs" aria-label="Breadcrumb">${groups}<span class="crumb-here" aria-current="page">${name}</span></nav>`;
  const switcher = `<button type="button" class="crumb crumb-here" id="siblingOpen" aria-current="page" aria-expanded="false" aria-controls="siblingMenu"
    aria-label="${name}: show ${siblings.length - 1} other entries in this group">${name}<span class="ms" aria-hidden="true">unfold_more</span></button>`;
  const links = siblings.map((sibling) => `<li><a class="crumb-link" href="${libraryHref(`#/${esc(sibling.id)}/overview`)}" data-option data-id="${esc(sibling.id)}"${sibling === entry ? ' aria-current="page"' : ''}>${esc(displayName(sibling))}</a></li>`).join('');
  return `<nav class="crumbs" aria-label="Breadcrumb">${groups}<span class="crumb-switch">${switcher}
    <ul class="crumb-menu" id="siblingMenu" aria-label="Entries in this group" hidden>${links}</ul></span></nav>`;
}

/**
 * Makes the crumbs work: a group opens the header menu, the last crumb opens the sibling list.
 *
 * @param {{ go: (id: string) => void, openGroup: (key: string) => void }} actions
 * @returns {void}
 */
export function bindCrumbs({ go, openGroup }) {
  $('#page').addEventListener('click', (event) => {
    const target = event.target;
    const group = closest(target, '[data-act="crumb-group"]');
    if (group) { openGroup(group.dataset.group); return; }
    const opener = closest(target, '#siblingOpen');
    if (opener) {
      if (isPopupOpen(opener)) closePopup(); else showPopup({ trigger: opener, panel: $('#siblingMenu') }, 'current');
      return;
    }
    const link = closest(target, '.crumb-link');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    closePopup();
    go(link.dataset.id);
  });
}
