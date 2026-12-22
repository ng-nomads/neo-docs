// @ts-check
/* The root of a relation tree: the entity name and kind, and the access line (Public API with the import line, or Internal). */
import { esc } from '../../core/dom.js';
import { importLine } from '../inventory/inventory-index.js';
import { kindIcon, kindWord } from '../inventory/relation-words.js';

/** @typedef {import('../inventory/inventory-index.js').GraphNode} GraphNode */

/** Where the public entity is exported: its entry point, and the other entry points that export it too. */
function exportedFrom(node) {
  const entity = node.entity;
  if (!entity || !entity.importFrom) return 'Exported from the library entry.';
  const also = (entity.alsoExportedFrom || []).map((path) => `<code>${esc(path)}</code>`);
  return `Exported from <code>${esc(entity.importFrom)}</code>${also.length ? `, also from ${also.join(', ')}` : ''}.`;
}

/**
 * The access line of the root: "Public API" with the import line, or "Internal".
 *
 * @param {GraphNode} node
 * @param {boolean} hasImport
 * @returns {string}
 */
export function accessHtml(node, hasImport) {
  if (node.isExternal) return `<p class="access-line"><span class="ms" aria-hidden="true">deployed_code</span>From the package <code>${esc(node.package)}</code></p>`;
  if (!node.isPublic) return '<p class="access-line is-internal"><span class="ms" aria-hidden="true">lock</span><span><strong>Internal.</strong> Not in the public API. Apps cannot import it.</span></p>';
  const line = node.entity ? importLine(node.entity) : '';
  const code = hasImport && line
    ? `<div class="import-line"><code>${esc(line)}</code><button type="button" class="icon-btn" data-copy-import="${esc(line)}" aria-label="Copy the import line" title="Copy the import line"><span class="ms" aria-hidden="true">content_copy</span></button></div>`
    : '';
  return `<p class="access-line is-public"><span class="ms" aria-hidden="true">public</span><span><strong>Public API.</strong> ${exportedFrom(node)}</span></p>${code}`;
}

/**
 * The root of the tree: the entity whose point of view the tree shows.
 *
 * @param {GraphNode} node
 * @param {boolean} hasImport
 * @returns {string}
 */
export function rootHtml(node, hasImport) {
  return `<div class="rtree-root"><span class="ms rtree-root-icon" aria-hidden="true">${kindIcon(node.kind)}</span>
    <div class="rtree-root-main"><p class="rtree-root-name"><span class="rtree-root-title">${esc(node.name)}</span><span class="rtree-root-kind">${kindWord(node.kind)}</span></p>
    ${accessHtml(node, hasImport)}</div></div>`;
}
