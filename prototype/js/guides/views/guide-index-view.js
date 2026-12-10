// @ts-check
/*
 * The guides index (#/guides): every guide by group, with a one-line summary and the reading time.
 * Wide screens: the top groups on the left (links that move to the group, with counts), the lists
 * on the right. A sub-group is a small heading inside its top group ("ADR"); deeper folders join
 * it and show in the second line of the row. Narrow screens: one column. Rows are links with a
 * 48 px target on touch.
 */
import { esc } from '../../core/dom.js';
import { LIB } from '../../core/library-state.js';
import { crumbsHtml, headHtml } from '../../dashboard/views/view-frame.js';
import { groupHref, groupSectionId, guideHref, readingMinutes } from '../guide-model.js';
import { childrenOf, folderUnder, guideTree, guidesOf } from '../guide-tree.js';

/** @typedef {import('../guide-load.js').Guide} Guide */
/** @typedef {import('../guide-load.js').GuideIndex} GuideIndex */

/** "1 guide", "12 guides". */
export const guideWord = (count) => `${count} ${count === 1 ? 'guide' : 'guides'}`;

function rowHtml(node, guide) {
  const note = [folderUnder(node, guide), guide.summary].filter(Boolean).join(' · ');
  const summary = note ? `<span class="guide-row-summary">${esc(note)}</span>` : '';
  return `<li><a class="guide-row" href="${guideHref(guide.slug)}">
    <span class="guide-row-main"><span class="guide-row-title">${esc(guide.title)}</span>${summary}</span>
    <span class="guide-row-meta">${readingMinutes(guide)} min</span></a></li>`;
}

/** The rows of a node, with a heading for a sub-group. */
function rowsHtml(index, node) {
  const head = node.depth ? `<h3 class="guide-sub-head" id="${groupSectionId(node.path)}">${esc(node.label)}</h3>` : '';
  const guides = guidesOf(index, node.own);
  return guides.length ? `${head}<ul class="guide-rows">${guides.map((guide) => rowHtml(node, guide)).join('')}</ul>` : '';
}

/** A link of the side list: a top group, or an indented sub-group. */
function jumpHtml(node) {
  return `<li><a class="guide-jump${node.depth ? ' is-sub' : ''}" href="${groupHref(node.path)}"><span>${esc(node.label)}</span><span class="nav-count">${node.slugs.length}</span></a></li>`;
}

/**
 * The index page. A sub-group with one guide has no heading (guide-tree.js).
 *
 * @param {GuideIndex} index
 * @returns {string}
 */
export function guideIndexHtml(index) {
  const nodes = guideTree(index);
  const lead = `${guideWord(index.count)} about ${esc(LIB.name)}, from the markdown files of the library. Select a guide to read it.`;
  const sections = nodes.filter((node) => !node.depth).map((top) => `<section class="guide-group card" aria-labelledby="${groupSectionId(top.path)}">
      <div class="guide-group-head"><h2 id="${groupSectionId(top.path)}">${esc(top.label)}</h2><span class="guide-group-count">${guideWord(top.slugs.length)}</span></div>
      ${[top, ...childrenOf(index, top.key)].map((node) => rowsHtml(index, node)).join('')}</section>`);
  return `${crumbsHtml([{ label: 'Guides' }])}${headHtml({ title: 'Guides', lead })}
    <div class="guide-index"><nav class="guide-jumps" aria-label="Guide groups"><h2 class="guide-side-head">Groups</h2><ul>${nodes.map(jumpHtml).join('')}</ul></nav>
      <div class="guide-groups">${sections.join('')}</div></div>`;
}

/**
 * The index while the guides load, or when they did not load.
 *
 * @param {string} lead
 * @param {boolean} isError
 * @returns {string}
 */
export function guideStatusHtml(lead, isError) {
  const action = isError ? '<button type="button" class="btn" data-guide-act="retry"><span class="ms" aria-hidden="true">refresh</span>Try again</button>' : '';
  const rows = isError ? '' : '<div class="dash-skeleton" aria-busy="true" aria-label="Loading"><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div></div>';
  return `${crumbsHtml([{ label: 'Guides' }])}${headHtml({ title: 'Guides', lead: esc(lead), action })}${rows}`;
}
