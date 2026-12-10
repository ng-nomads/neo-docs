// @ts-check
/*
 * The parts that every diagram shares: the text measure, the arrow heads (hollow triangle for
 * extends and implements, open arrow for use and dependency), the box (kind icon, name, meta
 * line; a link to the item view, a dashed border for a package class) and the line key. All
 * colours come from CSS classes (css/dashboard/diagram.css), so a diagram follows the theme.
 */
import { esc } from '../../core/dom.js';
import { kindIcon } from '../inventory/relation-words.js';
import { itemHref } from '../tree/tree-html.js';

/**
 * A box to draw. `href` makes it a link; `action` makes it a button (data-diagram-act).
 * @typedef {{ id: string, x: number, y: number, width: number, height: number, name: string, meta: string,
 *   role: string, node: import('../inventory/inventory-index.js').GraphNode | null }} DrawBox
 */

/**
 * The room for one row of a diagram on the page now, in px (the page width less the card padding).
 *
 * @returns {number}
 */
export const diagramRoom = () => Math.max(300, (document.getElementById('page')?.clientWidth || 1200) - 48);

const CANVAS = { context: /** @type {CanvasRenderingContext2D | null} */ (null) };

/**
 * Measures a box text with the page font (a canvas; no layout of the page).
 *
 * @param {string} text
 * @param {boolean} isName
 * @returns {number}
 */
export function measureText(text, isName) {
  if (!CANVAS.context) CANVAS.context = document.createElement('canvas').getContext('2d');
  if (!CANVAS.context) return text.length * (isName ? 7.6 : 6.6);
  CANVAS.context.font = isName ? '500 13.5px Roboto, system-ui, sans-serif' : '400 12px Roboto, system-ui, sans-serif';
  return Math.ceil(CANVAS.context.measureText(text).width);
}

/**
 * The arrow heads of a diagram: `<id>-triangle` (hollow, UML generalization and realization) and
 * `<id>-arrow` (open, UML dependency).
 *
 * @param {string} id
 * @returns {string}
 */
export const markersHtml = (id) => `<defs>
  <marker id="${id}-triangle" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto" markerUnits="userSpaceOnUse"><path class="diagram-head" d="M11 6 L1 1 L1 11 Z"></path></marker>
  <marker id="${id}-arrow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto" markerUnits="userSpaceOnUse"><path class="diagram-arrow" d="M1 1 L11 6 L1 11"></path></marker></defs>`;

/** The class names of a box: its role, and external or internal. */
function boxClass(box) {
  const classes = ['diagram-box', `is-${box.role}`];
  if (box.node && box.node.isExternal) classes.push('is-external');
  if (box.node && !box.node.isExternal && !box.node.isPublic) classes.push('is-internal');
  return classes.join(' ');
}

/** The shapes and texts of one box. */
function shapesHtml(box) {
  const icon = !box.node ? 'more_horiz' : kindIcon(box.node.isExternal ? 'external' : box.node.kind);
  return `<rect x="${box.x + 0.5}" y="${box.y + 0.5}" width="${box.width - 1}" height="${box.height - 1}" rx="8"></rect>
    <text class="diagram-icon" x="${box.x + 12}" y="${box.y + 36}" aria-hidden="true">${icon}</text>
    <text class="diagram-name" x="${box.x + 40}" y="${box.y + 24}">${esc(box.name)}</text>
    <text class="diagram-meta" x="${box.x + 40}" y="${box.y + 42}">${esc(box.meta)}</text>`;
}

/**
 * One box: a link to its item view, a button ("+N more"), or plain (the entity itself).
 *
 * @param {DrawBox} box
 * @param {{ label?: string, action?: { name: string, diagram: string, key: string } }} [options]
 * @returns {string}
 */
export function boxHtml(box, options = {}) {
  const shapes = shapesHtml(box);
  const focusKey = `data-focus-key="${esc(box.id)}"`;
  if (options.action) {
    const { name, diagram, key } = options.action;
    return `<g class="${boxClass(box)}" role="button" tabindex="0" ${focusKey} data-diagram-act="${name}" data-diagram="${esc(diagram)}" data-key="${esc(key)}" aria-label="${esc(options.label || box.name)}">${shapes}</g>`;
  }
  if (box.role === 'root' || !box.node) return `<g class="${boxClass(box)}">${shapes}</g>`;
  return `<a class="${boxClass(box)}" href="${itemHref(box.id)}" ${focusKey} aria-label="${esc(options.label || box.name)}" data-diagram-id="${esc(box.id)}">${shapes}</a>`;
}

/**
 * The key of the line styles that a diagram uses.
 *
 * @param {('extends' | 'implements' | 'uses' | 'depends')[]} styles
 * @returns {string}
 */
export function legendHtml(styles) {
  const words = { extends: 'Extends', implements: 'Implements', uses: 'Uses (template, imports)', depends: 'Depends on (injects, queries, types)' };
  const sample = (style) => {
    const head = style === 'extends' || style === 'implements' ? '<path class="diagram-head" d="M38 6 L28 1 L28 11 Z"></path>' : '<path class="diagram-arrow" d="M28 1 L38 6 L28 11"></path>';
    return `<svg class="legend-line" width="40" height="12" viewBox="0 0 40 12" aria-hidden="true"><path class="diagram-line is-${style}" d="M2 6 H${style === 'extends' || style === 'implements' ? 30 : 37}"></path>${head}</svg>`;
  };
  return `<p class="diagram-legend" aria-hidden="true">${styles.map((style) => `<span>${sample(style)}${words[style]}</span>`).join('')}</p>`;
}

/**
 * The text form of a diagram for screen readers.
 *
 * @param {string[]} sentences
 * @returns {string}
 */
export const textListHtml = (sentences) => `<ul class="visually-hidden">${sentences.map((text) => `<li>${esc(text)}</li>`).join('')}</ul>`;
