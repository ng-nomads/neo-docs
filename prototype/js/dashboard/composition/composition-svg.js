// @ts-check
/*
 * The composition diagram as inline SVG: the entity in the middle, what uses it on the left, what
 * it encompasses on the right, in groups. Solid lines with an open arrow for template use and
 * imports, dashed lines for injection, queries and model types (UML dependency). A member with
 * relations of its own has a "+" control that opens one more level in place. Same boxes and
 * colours as the class diagram. A hidden list gives every relation as text.
 */
import { esc } from '../../core/dom.js';
import { boxHtml, legendHtml, markersHtml, measureText, textListHtml } from '../diagram/svg-parts.js';
import { keepDiagram, openKeysOf } from '../diagram/diagram-state.js';
import { edgeWords } from '../inventory/relation-words.js';
import { nodeOf } from '../inventory/inventory-index.js';
import { compositionGraph, hasComposition } from './composition-graph.js';
import { COLUMNS, layoutComposition } from './composition-layout.js';

/** @typedef {import('../inventory/inventory-index.js').InventoryIndex} InventoryIndex */



const CONTROL_RADIUS = COLUMNS.control;

/** The "+" or "−" control on the outer edge of a member with relations of its own. */
function controlHtml(box, diagramId) {
  const member = box.member;
  const isRight = box.side === 'right';
  const centerX = isRight ? box.x + box.width : box.x;
  const centerY = box.y + box.height / 2;
  const what = isRight ? 'what it encompasses' : 'what uses it';
  const label = `${member.isOpen ? 'Hide' : 'Show'} ${what}: ${member.childCount} for ${member.node.name}`;
  return `<g class="diagram-control" role="button" tabindex="0" aria-expanded="${member.isOpen}" aria-label="${esc(label)}" data-focus-key="open:${esc(box.side)}:${esc(box.id)}"
    data-diagram-act="open" data-diagram="${esc(diagramId)}" data-key="open:${esc(box.side)}:${esc(box.id)}">
    <circle cx="${centerX}" cy="${centerY}" r="${CONTROL_RADIUS}"></circle>
    <path d="M${centerX - 4} ${centerY} H${centerX + 4}${member.isOpen ? '' : ` M${centerX} ${centerY - 4} V${centerY + 4}`}"></path></g>`;
}

/** One box with its accessible name, or a "+N more" control. */
function placedBoxHtml(box, diagramId) {
  if (box.role === 'more') return boxHtml(box, { label: `Show ${box.moreCount} more`, action: { name: 'more', diagram: diagramId, key: box.moreKey } });
  const relation = box.member ? `. ${box.member.types.map(edgeWords).join(', ')}` : '';
  const control = box.member && box.member.childCount ? controlHtml(box, diagramId) : '';
  return boxHtml(box, { label: `${box.node.name}, ${box.meta}${relation}` }) + control;
}

/** A line and its label. */
function lineHtml(line, diagramId) {
  return `<g class="diagram-link"><title>${esc(line.words)}</title><path class="diagram-line is-${line.style}" d="${line.path}" marker-end="url(#${diagramId}-arrow)"></path>
    ${line.label ? `<text class="diagram-label" x="${line.labelX}" y="${line.labelY}" text-anchor="${line.anchor}">${esc(line.label)}</text>` : ''}</g>`;
}

/**
 * The composition diagram of an entity, or a short line when nothing uses it and it uses nothing.
 *
 * @param {InventoryIndex} index
 * @param {string} rootId
 * @param {string} diagramId
 * @returns {string} HTML.
 */
export function compositionHtml(index, rootId, diagramId) {
  const open = openKeysOf(diagramId);
  const draw = () => {
    const graph = compositionGraph(index, rootId, open);
    if (!hasComposition(graph)) return `<div class="diagram" id="${esc(diagramId)}"><p class="diagram-empty">Uses no other entity of the library, and no entity uses it.</p></div>`;
    const layout = layoutComposition(graph, nodeOf(index, rootId), measureText);
    const nameOf = (id) => nodeOf(index, id).name;
    const sentences = layout.lines.map((line) => `${nameOf(line.from)}: ${line.words}: ${nameOf(line.to)}.`);
    const texts = [
      ...layout.titles.map((title) => `<text class="diagram-title" x="${title.x}" y="${title.y}">${esc(title.text)}</text>`),
      ...layout.headings.map((heading) => `<text class="diagram-heading" x="${heading.x}" y="${heading.y}">${esc(heading.text)}</text>`),
    ].join('');
    return `<div class="diagram composition" id="${esc(diagramId)}">${legendHtml(['uses', 'depends'])}
      <div class="diagram-frame"><div class="diagram-scroll"><svg class="diagram-svg" tabindex="-1" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}"
        role="group" aria-label="${esc(`Composition diagram of ${nameOf(rootId)}`)}">${markersHtml(diagramId)}${texts}
        <g class="diagram-lines">${layout.lines.map((line) => lineHtml(line, diagramId)).join('')}</g>${layout.boxes.map((box) => placedBoxHtml(box, diagramId)).join('')}</svg></div></div>
      ${textListHtml(sentences)}</div>`;
  };
  keepDiagram(diagramId, open, draw);
  return draw();
}
