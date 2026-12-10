// @ts-check
/*
 * The class diagram of one entity as inline SVG, in the style of UML: a solid line with a hollow
 * triangle for extends (generalization), a dashed line with a hollow triangle for implements
 * (realization). Ancestors above the entity, subtypes below it, at full depth. A wide row shows
 * "+N more", which opens the row in place; an open row that is too wide scales the diagram down. A hidden list gives the relations as text.
 */
import { esc } from '../../core/dom.js';
import { boxHtml, diagramRoom, legendHtml, markersHtml, measureText, textListHtml } from '../diagram/svg-parts.js';
import { keepDiagram, openKeysOf } from '../diagram/diagram-state.js';
import { heritageGraph, hasHeritage } from './heritage-graph.js';
import { BOX, boxText, boxWidth, fitText, layoutHeritage } from './heritage-layout.js';
import { limitRows } from './layered-rows.js';

/** @typedef {import('./heritage-layout.js').HeritageLayout} HeritageLayout */
/** @typedef {import('./heritage-graph.js').HeritageGraph} HeritageGraph */
/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */

/** The smallest scale of a wide class diagram before it scrolls. */
const MIN_SCALE = 0.7;

/** The sentence of a link: "TextInputComponent implements Validator." */
const linkSentence = (link, nameOf) => `${nameOf(link.from)} ${link.type} ${nameOf(link.to)}.`;

/**
 * The SVG of a laid-out layered graph: lines first, then boxes. Shared with the library map.
 *
 * @param {HeritageGraph} graph
 * @param {HeritageLayout} layout
 * @param {string} diagramId
 * @param {string} label The accessible name of the diagram.
 * @param {number} [room] The width of the card. A wider diagram scales down to fit, to 70 % at
 *   least; only a diagram that is still wider scrolls.
 * @returns {string}
 */
export function layeredSvgHtml(graph, layout, diagramId, label, room = Infinity) {
  const scale = layout.width > room ? Math.max(MIN_SCALE, room / layout.width) : 1;
  const size = `width="${Math.round(layout.width * scale)}" height="${Math.round(layout.height * scale)}"`;
  const names = new Map(layout.boxes.map((box) => [box.id, box.node ? box.node.name : box.name]));
  const nameOf = (id) => names.get(id) || id;
  const lines = layout.paths.map((path) => `<path class="diagram-line is-${path.type}" d="${path.path}" marker-end="url(#${diagramId}-triangle)"></path>`).join('');
  const boxes = layout.boxes.map((box) => {
    if (box.role === 'more') return boxHtml(box, { label: `Show ${box.moreCount} more in this row`, action: { name: 'more', diagram: diagramId, key: box.id } });
    const relation = graph.links.filter((link) => link.from === box.id || link.to === box.id).map((link) => linkSentence(link, nameOf)).join(' ');
    return boxHtml(box, { label: `${nameOf(box.id)}, ${box.meta}. ${relation}` });
  }).join('');
  return `<div class="diagram-frame"><div class="diagram-scroll"><svg class="diagram-svg" tabindex="-1" ${size} viewBox="0 0 ${layout.width} ${layout.height}"
    role="group" aria-label="${esc(label)}">${markersHtml(diagramId)}<g class="diagram-lines">${lines}</g>${boxes}</svg></div></div>
    ${textListHtml(graph.links.map((link) => linkSentence(link, nameOf)))}`;
}

/**
 * The class diagram of an entity, or a short line when it has no inheritance.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @param {string} diagramId The element id.
 * @returns {string} HTML.
 */
export function heritageHtml(index, rootId, diagramId) {
  const full = heritageGraph(index, rootId);
  if (!hasHeritage(full)) return '<p class="diagram-empty">Extends and implements nothing in the library or a package, and nothing extends it.</p>';
  const open = openKeysOf(diagramId);
  const draw = () => {
    const graph = limitRows(full, open, rootId, { width: diagramRoom(), gap: BOX.gapX, widthOf: (node) => boxWidth(fitText(boxText(node), measureText), measureText) });
    const room = diagramRoom();
    const layout = layoutHeritage(graph, measureText, room / MIN_SCALE);
    const name = full.nodes[0].node.name;
    return `<div class="diagram heritage" id="${esc(diagramId)}">${legendHtml(['extends', 'implements'])}${layeredSvgHtml(graph, layout, diagramId, `Class diagram of ${name}`, room)}</div>`;
  };
  keepDiagram(diagramId, open, draw);
  return draw();
}
