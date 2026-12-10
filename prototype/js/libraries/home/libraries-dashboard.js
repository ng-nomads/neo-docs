// @ts-check
/*
 * The all-libraries dashboard (`#/dashboard` on a site with more than one library, docs/MULTI-LIBRARY.md
 * 7.4): a table with one row per library (declarations, public share, undocumented, deprecated,
 * unreferenced, uses from other libraries), the library dependency diagram, and "Most used across
 * libraries" from relations.json. Each library links to its own dashboard. The counts come from
 * site.json; only relations.json loads (small), never the inventories of the libraries.
 */
import { esc } from '../../core/dom.js';
import { libraryTitle, otherLibraryHref, siteIndex, siteLibraries, siteSlugs } from '../../core/site-scope.js';
import { kindIcon, kindWord } from '../../dashboard/inventory/relation-words.js';
import { itemHref } from '../../dashboard/tree/tree-html.js';
import { crumbsHtml, formatCount, headHtml } from '../../dashboard/views/view-frame.js';
import { relationNode } from '../relations/site-relations.js';
import { slugOfSiteId } from '../site/site-routes.js';
import { dependencyDiagramHtml } from './dependency-diagram.js';

const TOP_COUNT = 8;

/**
 * The number of distinct users from other libraries of each target, and of each library.
 *
 * @param {SiteRelations} relations
 * @returns {{ byTarget: Map<string, Set<string>>, byLibrary: Map<string, number> }}
 */
export function crossUse(relations) {
  const slugs = siteSlugs();
  const byTarget = new Map();
  relations.edges.forEach((edge) => {
    if (slugOfSiteId(edge.from, slugs) === slugOfSiteId(edge.to, slugs)) return;
    byTarget.set(edge.to, (byTarget.get(edge.to) || new Set()).add(edge.from));
  });
  const byLibrary = new Map();
  byTarget.forEach((users, target) => {
    const slug = slugOfSiteId(target, slugs);
    byLibrary.set(slug, (byLibrary.get(slug) || 0) + users.size);
  });
  return { byTarget, byLibrary };
}

/** One row of the table: a library and its health counts. */
function rowHtml(record, usedBy) {
  const stats = record.stats;
  const share = stats.declarations ? Math.round(((stats.public || 0) / stats.declarations) * 100) : 0;
  const cell = (label, value) => `<td class="lib-num" data-label="${label}">${value === undefined ? '–' : formatCount(value)}</td>`;
  return `<tr><td class="list-name" data-label="Library"><a href="${otherLibraryHref(record.slug, '#/dashboard')}">${esc(record.title || record.name)}</a>
      <span class="list-summary">v${esc(record.version)} · ${record.entryPoints.length} ${record.entryPoints.length === 1 ? 'entry point' : 'entry points'}</span></td>
    ${cell('Declarations', stats.declarations)}<td class="lib-num" data-label="Public">${stats.public === undefined ? '–' : `${share} %`}</td>
    ${cell('Undocumented', stats.undocumented)}${cell('Deprecated', stats.deprecated)}${cell('Unreferenced', stats.unreferenced)}
    ${cell('Used elsewhere', usedBy === null ? undefined : usedBy)}</tr>`;
}

function tableHtml(use) {
  const rows = siteLibraries().map((record) => rowHtml(record, use ? use.byLibrary.get(record.slug) || 0 : null));
  return `<div class="list-card card"><div class="lib-table-scroll"><table class="list-table lib-table"><thead><tr><th scope="col">Library</th><th scope="col" class="lib-num">Declarations</th>
    <th scope="col" class="lib-num">Public</th><th scope="col" class="lib-num">Undocumented</th><th scope="col" class="lib-num">Deprecated</th>
    <th scope="col" class="lib-num">Unreferenced</th><th scope="col" class="lib-num" title="Entities of this library that other libraries use"><span aria-hidden="true">Used elsewhere</span><span class="visually-hidden">Used by other libraries</span></th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
}

/** The declarations that other libraries use most: name, library and the number of users. */
function mostUsedHtml(relations, use) {
  const top = [...use.byTarget.entries()].sort((first, second) => second[1].size - first[1].size || first[0].localeCompare(second[0])).slice(0, TOP_COUNT);
  if (!top.length) return '<p class="diagram-empty">No library uses a declaration of another library.</p>';
  const rows = top.map(([id, users]) => {
    const node = relationNode(relations, id);
    const from = [...new Set([...users].map((user) => libraryTitle(slugOfSiteId(user, siteSlugs()))))].join(', ');
    return `<li class="top-row"><span class="ms top-icon" aria-hidden="true">${kindIcon(node.kind)}</span>
      <span class="top-main"><a href="${itemHref(id)}">${esc(node.name)}</a><span class="top-meta">${kindWord(node.kind)} · ${esc(libraryTitle(node.library))} · used from ${esc(from)}</span></span>
      <span class="top-value">${formatCount(users.size)}</span></li>`;
  });
  return `<ol class="top-list">${rows.join('')}</ol>`;
}

/**
 * The all-libraries dashboard.
 *
 * @param {SiteRelations | null} relations Null while relations.json loads.
 * @returns {string} HTML.
 */
export function librariesDashboardHtml(relations) {
  const use = relations ? crossUse(relations) : null;
  const lead = `Every library of ${esc(siteIndex().workspace.name)}, read from the source. Select a library to see its own dashboard.`;
  const most = relations ? mostUsedHtml(relations, use) : '<div class="dash-skeleton" aria-busy="true" aria-label="Loading"><div class="skeleton-row"></div></div>';
  return `${crumbsHtml([{ label: 'All libraries', href: '#/' }, { label: 'Dashboard' }])}${headHtml({ title: 'Dashboard', lead })}
    <section class="lib-section" aria-label="Libraries">${tableHtml(use)}</section>
    <div class="dash-panels lib-panels">
      <section class="dash-panel card" aria-labelledby="lib-dep-h"><div class="panel-head"><h2 id="lib-dep-h">Library dependencies</h2></div>
        <div class="lib-deps-body">${dependencyDiagramHtml(siteLibraries())}</div></section>
      <section class="dash-panel card" aria-labelledby="lib-top-h"><div class="panel-head"><h2 id="lib-top-h">Most used across libraries</h2><span class="panel-unit">Used by</span></div>${most}</section>
    </div>`;
}
