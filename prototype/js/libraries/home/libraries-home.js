// @ts-check
/*
 * The libraries home (`#/`, docs/MULTI-LIBRARY.md 7.1), only on a site with more than one library:
 * one row per library (title, version, install line, entry points, counts, links to its guides and
 * its dashboard), then the workspace guides, then the library dependency diagram.
 * Rows follow the list style of the site (bookmark rows), not tiles.
 */
import { esc } from '../../core/dom.js';
import { libraryTitle, otherLibraryHref, siteIndex, siteLibraries } from '../../core/site-scope.js';
import { isDashboardOn } from '../../dashboard/dashboard-option.js';
import { headHtml } from '../../dashboard/views/view-frame.js';
import { guideHref } from '../../guides/guide-model.js';
import { dependencyDiagramHtml } from './dependency-diagram.js';
import { entriesText } from '../switcher/switcher-html.js';

/** @typedef {import('../../guides/guide-load.js').GuideIndex} GuideIndex */

/** "2 guides", "1 guide". */
const guidesText = (count) => `${count} ${count === 1 ? 'guide' : 'guides'}`;

/** The import paths of a library: the primary one, then the secondary ones with their counts. */
function entryPointsHtml(record) {
  if (record.entryPoints.length < 2) return '';
  const items = record.entryPoints.map((entryPoint) => `<li><code>${esc(entryPoint.importPath)}</code><span class="lib-row-quiet">${entryPoint.exportCount} ${entryPoint.exportCount === 1 ? 'export' : 'exports'}</span></li>`);
  return `<div class="lib-row-entries"><span class="lib-row-label">Entry points</span><ul>${items.join('')}</ul></div>`;
}

/** The libraries this one depends on, as links. */
function dependsHtml(record) {
  const links = (record.dependsOn || []).map((slug) => `<a href="${otherLibraryHref(slug, '#/')}">${esc(libraryTitle(slug))}</a>`);
  return links.length ? `<p class="lib-row-quiet">Depends on ${links.join(', ')}</p>` : '';
}

/** The links of a row: its components (the home), its guides and its dashboard. */
function rowLinksHtml(record) {
  const links = [`<a class="text-btn" href="${otherLibraryHref(record.slug, '#/')}"><span class="ms" aria-hidden="true">widgets</span>${entriesText(record)}</a>`];
  if (record.stats.guides) links.push(`<a class="text-btn" href="${otherLibraryHref(record.slug, '#/guides')}"><span class="ms" aria-hidden="true">menu_book</span>${guidesText(record.stats.guides)}</a>`);
  if (isDashboardOn()) links.push(`<a class="text-btn" href="${otherLibraryHref(record.slug, '#/dashboard')}"><span class="ms" aria-hidden="true">monitoring</span>Dashboard</a>`);
  return `<div class="lib-row-links">${links.join('')}</div>`;
}

/** One library row. */
function rowHtml(record) {
  const install = `npm i ${record.name}`;
  const description = record.description ? `<p class="lib-row-desc">${esc(record.description)}</p>` : '';
  return `<li class="lib-row">
    <div class="lib-row-main">
      <h3 class="lib-row-title"><a href="${otherLibraryHref(record.slug, '#/')}">${esc(record.title || record.name)}</a><span class="lib-row-ver">v${esc(record.version)}</span></h3>
      ${description}
      <div class="lib-install"><code>${esc(install)}</code><button type="button" class="icon-btn" data-copy="${esc(install)}" aria-label="Copy the install line"><span class="ms" aria-hidden="true">content_copy</span></button></div>
      ${entryPointsHtml(record)}${dependsHtml(record)}
    </div>
    <dl class="lib-row-stats">
      <div><dt>${record.stats.directives ? 'Components and directives' : 'Components'}</dt><dd>${record.stats.components + record.stats.directives}</dd></div>
      <div><dt>Declarations</dt><dd>${record.stats.declarations}</dd></div>
      <div><dt>${record.entryPoints.length === 1 ? 'Entry point' : 'Entry points'}</dt><dd>${record.entryPoints.length}</dd></div>
    </dl>
    ${rowLinksHtml(record)}</li>`;
}

/**
 * The workspace guides: the titles when the index is loaded, else a link to the list.
 *
 * @param {GuideIndex | null} guides
 * @returns {string} HTML.
 */
function workspaceGuidesHtml(guides) {
  const count = siteIndex().guides.count || 0;
  if (!count) return '';
  const rows = guides
    ? guides.guides.map((guide) => `<li><a class="lib-guide" href="${guideHref(guide.slug)}"><span class="ms" aria-hidden="true">article</span><span class="lib-guide-main"><span class="lib-guide-title">${esc(guide.title)}</span>${guide.summary ? `<span class="lib-row-quiet">${esc(guide.summary)}</span>` : ''}</span></a></li>`).join('')
    : `<li><a class="lib-guide" href="#/guides"><span class="ms" aria-hidden="true">menu_book</span><span class="lib-guide-title">${guidesText(count)}</span></a></li>`;
  return `<section class="lib-section" aria-labelledby="lib-guides-h"><div class="lib-section-head"><h2 id="lib-guides-h">Workspace guides</h2><a class="text-btn" href="#/guides">All workspace guides</a></div>
    <ul class="lib-guides card">${rows}</ul></section>`;
}

/**
 * The libraries home.
 *
 * @param {GuideIndex | null} guides The workspace guides when they are loaded.
 * @returns {string} HTML.
 */
export function librariesHomeHtml(guides) {
  const site = siteIndex();
  const libraries = siteLibraries();
  const total = libraries.reduce((sum, record) => sum + record.stats.components + record.stats.directives, 0);
  const lead = `${libraries.length} libraries and ${total} documented components and directives in one workspace. Choose a library to see its pages.`;
  return `${headHtml({ title: site.workspace.name, lead })}
    <section class="lib-section" aria-labelledby="lib-list-h"><h2 id="lib-list-h" class="visually-hidden">Libraries</h2>
      <ul class="lib-rows card">${libraries.map(rowHtml).join('')}</ul></section>
    ${workspaceGuidesHtml(guides)}
    <section class="lib-section" aria-labelledby="lib-deps-h"><h2 id="lib-deps-h">Dependencies</h2>
      <div class="lib-deps-card card">${dependencyDiagramHtml(libraries)}</div></section>`;
}
