// @ts-check
/*
 * The reading page of a guide (#/guides/<slug>): breadcrumbs, the title with the group and the
 * reading time, then three columns on wide screens:
 *   left   the guides of the same group (the open one marked; under it its headings when the
 *          right column has no room),
 *   middle the guide at a comfortable reading width,
 *   right  "On this page": the headings; the one in view is marked (guide-toc.js).
 * Under the guide: the previous and the next guide of the group. Narrow screens: one column, the
 * headings in a "Contents" disclosure above the guide.
 */
import { esc } from '../../core/dom.js';
import { crumbsHtml } from '../../dashboard/views/view-frame.js';
import { groupHref, groupLine, guideHref, guidesHash, neighboursOf, readingMinutes, siblingsOf } from '../guide-model.js';

/** @typedef {import('../guide-load.js').Guide} Guide */
/** @typedef {import('../guide-load.js').GuideIndex} GuideIndex */

/** At most this many headings in a table of contents (H2 and H3). */
const TOC_LIMIT = 40;

/**
 * The headings of a guide as a list of links. `className` names the list.
 *
 * @param {Guide} guide
 * @param {string} className
 * @returns {string}
 */
export function headingListHtml(guide, className) {
  const headings = guide.headings.filter((heading) => heading.depth <= 3).slice(0, TOC_LIMIT);
  if (!headings.length) return '';
  const rows = headings.map((heading) => `<li class="d${heading.depth}"><a href="${guideHref(guide.slug, heading.id)}" data-heading="${esc(heading.id)}">${esc(heading.text)}</a></li>`);
  return `<ul class="${className}">${rows.join('')}</ul>`;
}

function railHtml(index, guide) {
  const rows = siblingsOf(index, guide).map((sibling) => {
    const isOpen = sibling.slug === guide.slug;
    const link = `<a class="guide-rail-link" href="${guideHref(sibling.slug)}"${isOpen ? ' aria-current="page"' : ''}>${esc(sibling.title)}</a>`;
    return `<li>${link}${isOpen ? headingListHtml(guide, 'guide-rail-toc') : ''}</li>`;
  });
  return `<nav class="guide-rail" aria-label="Guides in ${esc(groupLine(guide.group))}"><h2 class="guide-side-head">${esc(guide.group[guide.group.length - 1])}</h2>
    <ul class="guide-rail-list">${rows.join('')}</ul></nav>`;
}

function tocHtml(guide) {
  const list = headingListHtml(guide, 'guide-toc-list');
  return list ? `<nav class="guide-toc" aria-label="On this page"><h2 class="guide-side-head">On this page</h2>${list}</nav>` : '<div class="guide-toc" aria-hidden="true"></div>';
}

function neighbourHtml(guide, word, icon) {
  if (!guide) return '<span></span>';
  return `<a class="guide-step is-${word.toLowerCase()}" href="${guideHref(guide.slug)}"><span class="guide-step-word">${icon === 'west' ? `<span class="ms" aria-hidden="true">${icon}</span>` : ''}${word}${icon === 'east' ? `<span class="ms" aria-hidden="true">${icon}</span>` : ''}</span>
    <span class="guide-step-title">${esc(guide.title)}</span></a>`;
}

/**
 * The page of a guide. `html` is the guide body, or null while it loads.
 *
 * @param {GuideIndex} index
 * @param {Guide} guide
 * @param {string | null} html
 * @returns {string}
 */
export function guidePageHtml(index, guide, html) {
  const crumbs = [{ label: 'Guides', href: guidesHash() }, ...guide.group.map((label, depth) => ({ label, href: groupHref(guide.group.slice(0, depth + 1)) })), { label: guide.title }];
  const { previous, next } = neighboursOf(index, guide);
  const contents = headingListHtml(guide, 'guide-contents-list');
  const body = html === null
    ? '<div class="dash-skeleton" aria-busy="true" aria-label="Loading"><div class="skeleton-row"></div><div class="skeleton-row"></div></div>'
    : html;
  return `${crumbsHtml(crumbs)}<div class="page-head guide-head"><h1>${esc(guide.title)}</h1>
      <div class="page-meta"><span>${esc(groupLine(guide.group))}</span><span class="dot">${readingMinutes(guide)} min read</span><span class="dot guide-file">${esc(guide.file.replace(/^\{config\}\//, ''))}</span></div></div>
    <div class="guide-layout">${railHtml(index, guide)}
      <div class="guide-main">${contents ? `<details class="guide-contents"><summary>Contents</summary>${contents}</details>` : ''}
        <article class="card md guide-body" id="guideBody">${body}</article>
        <nav class="guide-steps" aria-label="Guides in this group">${neighbourHtml(previous, 'Previous', 'west')}${neighbourHtml(next, 'Next', 'east')}</nav></div>
      ${tocHtml(guide)}</div>`;
}
