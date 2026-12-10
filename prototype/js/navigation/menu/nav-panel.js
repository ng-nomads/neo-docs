// @ts-check
/*
 * The HTML of the header menu "Components": the groups on the left (a vertical tab list), the
 * entries of the selected group on the right, in columns, with the sub-groups as small headings.
 * On a narrow screen the same panel shows one side at a time (nav-menu.js sets data-step).
 */
import { isSitePage, libraryHref } from '../../core/site-scope.js';
import { esc } from '../../core/dom.js';
import { displayName, state } from '../../core/library-state.js';
import { kindNames } from '../../core/entry-kinds.js';
import { qualityMarkHtml } from '../../quality/quality-mark.js';
import { EXAMPLES_KEY, entryGroups, findGroup, patternFolders } from '../model/nav-model.js';
import { isDashboardOn } from '../../dashboard/dashboard-option.js';
import { guideCount } from '../../guides/guide-load.js';
import { otherLibrariesHtml, sheetLibraryHtml } from '../../libraries/switcher/switcher-html.js';
import { sheetBundleHtml } from '../../bundle/bundle-header.js';

/** @typedef {import('../model/group-model.js').GroupNode} GroupNode */

/** "1 entry", "40 entries", "2 pages". */
const countWord = (count, word) => `${count} ${count === 1 ? word : word.replace(/y$/, 'ie') + 's'}`;

/**
 * The tabs of the left side: one per top group, then Examples when the library has pattern pages.
 *
 * @returns {{ key: string, label: string, count: number }[]}
 */
export function groupTabs() {
  const tabs = entryGroups().map((group) => ({ key: group.key, label: group.label, count: group.count }));
  const patternCount = patternFolders().reduce((sum, folder) => sum + folder.patterns.length, 0);
  if (patternCount) tabs.push({ key: EXAMPLES_KEY, label: 'Examples', count: patternCount });
  return tabs;
}

function tabHtml(tab, index, selectedKey) {
  const isSelected = tab.key === selectedKey;
  const separator = tab.key === EXAMPLES_KEY ? '<div class="nav-sep" role="presentation"></div>' : '';
  return `${separator}<button type="button" role="tab" class="nav-tab" id="nav-tab-${index}" data-option data-group="${esc(tab.key)}"
    aria-selected="${isSelected}" aria-controls="navItems" tabindex="${isSelected ? 0 : -1}">
    <span class="nav-tab-label">${esc(tab.label)}</span><span class="nav-count" aria-label="${countWord(tab.count, 'entry')}">${tab.count}</span></button>`;
}

function entryLinkHtml(entry) {
  const current = entry.id === state.id && state.view !== 'pattern' ? ' aria-current="page"' : '';
  const flags = [entry.entryPoint, entry.kind !== 'component' && kindNames(entry.kind).one, !entry.isPublic && 'Internal', entry.deprecated && 'Deprecated'].filter(Boolean);
  const flagHtml = flags.length ? `<span class="nav-flag">${esc(flags.join(', '))}</span>` : '';
  return `<li><a class="nav-link" href="${libraryHref(`#/${esc(entry.id)}/overview`)}" data-option data-id="${esc(entry.id)}"${current}>
    <span class="nav-name">${esc(displayName(entry))}</span>${qualityMarkHtml(entry)}${flagHtml}</a></li>`;
}

function patternLinkHtml(pattern) {
  const current = state.patternId === pattern.id ? ' aria-current="page"' : '';
  return `<li><a class="nav-link" href="${libraryHref(`#/examples/${esc(pattern.id)}`)}" data-option data-pattern="${esc(pattern.id)}"${current}>
    <span class="nav-name">${esc(pattern.title)}</span><span class="nav-flag">${countWord(pattern.examples.length, 'example')}</span></a></li>`;
}

/** A sub-group: its heading and its entries; deeper groups follow it as their own sections. */
function subGroupHtml(group, parentLabels) {
  const labels = [...parentLabels, group.label];
  const own = group.items.length
    ? `<section class="nav-sub"><h3 class="nav-sub-head">${esc(labels.join(' › '))}</h3><ul class="nav-list">${group.items.map(entryLinkHtml).join('')}</ul></section>`
    : '';
  return own + group.children.map((child) => subGroupHtml(child, labels)).join('');
}

function groupBodyHtml(group) {
  const own = group.items.length ? `<section class="nav-sub is-own"><ul class="nav-list">${group.items.map(entryLinkHtml).join('')}</ul></section>` : '';
  return own + group.children.map((child) => subGroupHtml(child, [])).join('');
}

function examplesBodyHtml() {
  return patternFolders().map((folder) => `<section class="nav-sub"><h3 class="nav-sub-head">${esc(folder.label)}</h3>
    <ul class="nav-list">${folder.patterns.map(patternLinkHtml).join('')}</ul></section>`).join('');
}

/** A group with this many entries or fewer is one list (css: .nav-columns.is-short). */
const SHORT_GROUP = 8;

/**
 * The right side: the head of the selected group and its entries.
 *
 * @param {string} key The selected group.
 * @returns {string} HTML.
 */
export function itemsHtml(key) {
  const isExamples = key === EXAMPLES_KEY;
  const group = isExamples ? null : findGroup(entryGroups(), key);
  if (!isExamples && !group) return '';
  const label = isExamples ? 'Examples' : group.label;
  const count = isExamples ? groupTabs().find((tab) => tab.key === key).count : group.count;
  const browse = isExamples ? '' : `<button type="button" class="text-btn nav-browse" data-browse="${esc(key)}">
    <span class="ms" aria-hidden="true">filter_list</span>Filter in search</button>`;
  return `<div class="nav-items-head">
      <button type="button" class="nav-back" data-act="nav-back"><span class="ms" aria-hidden="true">arrow_back</span>All groups</button>
      <h2 class="nav-items-title">${esc(label)}</h2><span class="nav-items-count">${countWord(count, isExamples ? 'page' : 'entry')}</span>${browse}
    </div>
    <div class="nav-columns${count <= SHORT_GROUP ? ' is-short' : ''}">${isExamples ? examplesBodyHtml() : groupBodyHtml(group)}</div>`;
}

/**
 * The top row of the narrow sheet: Components, Guides (when the site has them), Dashboard (when
 * it is on) and Bundle (when the site has the analysis). The shown part has the accent line, as the current page in the header.
 *
 * @param {'components' | 'guides'} shown
 * @returns {string}
 */
export function sheetSwitchHtml(shown) {
  const part = (id, label) => `<button type="button" class="nav-switch-item" data-sheet="${id}" aria-pressed="${shown === id}">${label}</button>`;
  const parts = [part('components', 'Components'), guideCount() > 0 && part('guides', 'Guides'),
    isDashboardOn() && `<a class="nav-switch-item" href="${isSitePage() ? '#/dashboard' : libraryHref('#/dashboard')}" data-option>Dashboard</a>`, sheetBundleHtml()].filter(Boolean);
  return `${sheetLibraryHtml()}<nav class="nav-switch" aria-label="Menu parts">${parts.join('')}</nav>`;
}

/**
 * The whole panel content for a selected group.
 *
 * @param {string} key
 * @returns {string} HTML.
 */
export function panelHtml(key) {
  const tabs = groupTabs();
  const index = Math.max(0, tabs.findIndex((tab) => tab.key === key));
  return `<div class="nav-panel-inner">
    <div class="nav-groups" role="tablist" aria-orientation="vertical" aria-label="Component groups">${tabs.map((tab, position) => tabHtml(tab, position, key)).join('')}</div>
    <div class="nav-items" id="navItems" role="tabpanel" aria-labelledby="nav-tab-${index}">${itemsHtml(key)}</div>
  </div>${otherLibrariesHtml()}`;
}
