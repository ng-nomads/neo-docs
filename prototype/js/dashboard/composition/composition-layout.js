// @ts-check
/*
 * The layout of the composition diagram: three columns: the users (grouped), the entity, and
 * what it encompasses (grouped). A group has a heading line and its boxes under it. The children
 * of an open member come right under it in the same column, indented, with a short elbow line,
 * so opening a node makes the diagram taller, never wider. The entity is centred on the shorter
 * side, so each bus ends at its last line. Lines are orthogonal, with the arrow at the used end
 * and a short label in the gap (a child's box names its relation). The boxes of a column line up on the outer edge. No DOM.
 */
import { BOX } from '../heritage/heritage-layout.js';
import { COLUMNS, columnWidth, placeColumn, rootSpan, sizedBox, stackSide } from './composition-boxes.js';
import { sideLines } from './composition-lines.js';

/** @typedef {import('./composition-graph.js').CompositionGraph} CompositionGraph */
/** @typedef {import('../heritage/heritage-layout.js').TextMeasure} TextMeasure */
/** @typedef {import('./composition-boxes.js').PlacedBox} PlacedBox */
/** @typedef {{ path: string, style: string, label: string, words: string, labelX: number, labelY: number, anchor: 'start' | 'end', from: string, to: string }} PlacedLine */
/** @typedef {{ text: string, x: number, y: number }} PlacedText */

export { COLUMNS };
export { lineLabel } from './composition-lines.js';

/**
 * The layout of a composition graph.
 *
 * @param {CompositionGraph} graph
 * @param {import('../inventory/inventory-index.js').GraphNode} rootNode
 * @param {TextMeasure} measure
 */
export function layoutComposition(graph, rootNode, measure) {
  const left = stackSide(graph.left, 'left', measure);
  const right = stackSide(graph.right, 'right', measure);
  const root = sizedBox(graph.rootId, rootNode, 'root', 'center', measure);
  const leftWidth = columnWidth(left.boxes);
  const rightWidth = columnWidth(right.boxes);
  const leftX = BOX.pad;
  const rootX = leftX + (leftWidth ? leftWidth + COLUMNS.gap : 0);
  const rightX = rootX + root.width + COLUMNS.gap;
  placeColumn(left.boxes, leftX, leftWidth, 'left');
  placeColumn(right.boxes, rightX, rightWidth, 'right');
  root.x = rootX;
  root.y = Math.round(COLUMNS.title + COLUMNS.heading + (rootSpan(left, right) - BOX.height) / 2);
  const contentBottom = Math.max(left.bottom, right.bottom, root.y + BOX.height);
  const titles = [
    ...(left.boxes.length ? [{ text: 'Used by', x: leftX, y: 18 }] : []),
    ...(right.boxes.length ? [{ text: 'Encompasses', x: rightX, y: 18 }] : []),
  ];
  const headings = [...left.headings.map((heading) => ({ ...heading, x: leftX })), ...right.headings.map((heading) => ({ ...heading, x: rightX }))];
  const width = (rightWidth ? rightX + rightWidth : rootX + root.width) + BOX.pad;
  return {
    boxes: [...left.boxes, root, ...right.boxes], lines: [...sideLines(left, root, false), ...sideLines(right, root, true)],
    titles, headings, width: Math.round(width), height: Math.round(contentBottom + BOX.pad),
  };
}
