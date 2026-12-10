// @ts-check
/*
 * The layout of a layered diagram (the class diagram and the library map): one row per level
 * (the top first), the boxes of a row side by side in graph order and centred, the box width from
 * its text. The gap above a row grows with the buses in it; the lines are in heritage-links.js.
 * Same graph, same layout. No DOM.
 */
import { accessWord, kindWord } from '../inventory/relation-words.js';
import { busesAbove, gapFor, layoutLinks } from './heritage-links.js';

/** @typedef {import('./heritage-graph.js').HeritageGraph} HeritageGraph */
/** @typedef {import('./heritage-graph.js').HeritageNode} HeritageNode */
/** @typedef {HeritageNode & { x: number, y: number, width: number, height: number, name: string, meta: string }} HeritageBox */
/** @typedef {{ from: string, to: string, type: string, path: string }} HeritagePath */
/** @typedef {{ boxes: HeritageBox[], paths: HeritagePath[], width: number, height: number }} HeritageLayout */

/**
 * Sizes in px. `inner`: the space for the icon and the side margins. `name` and `meta`: average
 * character widths, for an estimate when there is no text measure (tests).
 */
export const BOX = { height: 56, gapX: 20, pad: 12, minWidth: 140, maxWidth: 300, inner: 54, name: 7.6, meta: 6.6 };

/** The longest name in a box, in characters. A longer name ends with "…". */
const NAME_LIMIT = 40;

/**
 * Measures the two texts of a box in px.
 * @typedef {(text: string, isName: boolean) => number} TextMeasure
 */

/** @type {TextMeasure} */
const estimateText = (text, isName) => text.length * (isName ? BOX.name : BOX.meta);

/**
 * The two text lines of a box: the name, and the package or "Kind · Access".
 *
 * @param {HeritageNode} heritageNode
 * @returns {{ name: string, meta: string }}
 */
export function boxText(heritageNode) {
  if (heritageNode.role === 'more') return { name: `+${heritageNode.moreCount} more`, meta: 'Show all in this row' };
  const { node } = heritageNode;
  const name = node.name.length > NAME_LIMIT ? `${node.name.slice(0, NAME_LIMIT - 1)}…` : node.name;
  const meta = node.isExternal ? node.package || 'Package' : `${kindWord(node.kind)} · ${accessWord(node)}`;
  return { name, meta };
}

/**
 * The text of a box, cut with "…" so that the name fits in BOX.maxWidth.
 *
 * @param {{ name: string, meta: string }} text
 * @param {TextMeasure} [measure]
 * @returns {{ name: string, meta: string }}
 */
export function fitText(text, measure = estimateText) {
  const room = BOX.maxWidth - BOX.inner;
  let name = text.name;
  while (name.length > 4 && measure(name, true) > room) name = `${name.slice(0, -2)}…`;
  return { name, meta: text.meta };
}

/**
 * The width of a box for its text, between BOX.minWidth and BOX.maxWidth.
 *
 * @param {{ name: string, meta: string }} text
 * @param {TextMeasure} [measure]
 * @returns {number}
 */
export function boxWidth(text, measure = estimateText) {
  const needed = Math.max(measure(text.name, true), measure(text.meta, false)) + BOX.inner;
  return Math.round(Math.min(BOX.maxWidth, Math.max(BOX.minWidth, needed)));
}

/**
 * The rows of the diagram, top first: the nodes of each level in graph order.
 *
 * @param {HeritageNode[]} nodes
 * @returns {HeritageNode[][]}
 */
function rowsOf(nodes) {
  const levels = [...new Set(nodes.map((node) => node.level))].sort((first, second) => first - second);
  return levels.map((level) => nodes.filter((node) => node.level === level));
}

/**
 * Places the rows: each row centred, the gap above it from its number of buses.
 *
 * @param {HeritageNode[][]} rows
 * @param {{ from: string, to: string, type: string }[]} links
 * @param {TextMeasure} measure
 * @param {boolean} isStart Rows start at the left edge (a diagram wider than its card), else centred.
 */
function placeBoxes(rows, links, measure, isStart) {
  const sized = rows.map((row) => row.map((node) => {
    const text = fitText(boxText(node), measure);
    return { ...node, ...text, width: boxWidth(text, measure), height: BOX.height, x: 0, y: 0 };
  }));
  const rowWidth = (row) => row.reduce((sum, box) => sum + box.width, 0) + BOX.gapX * (row.length - 1);
  const width = Math.max(...sized.map(rowWidth)) + 2 * BOX.pad;
  const rowOf = new Map();
  let y = BOX.pad;
  sized.forEach((row, rowIndex) => {
    const buses = busesAbove(new Set(row.map((box) => box.id)), links);
    const gap = gapFor(buses.length);
    if (rowIndex) y += gap;
    let x = isStart ? BOX.pad : (width - rowWidth(row)) / 2;
    row.forEach((box) => {
      box.x = Math.round(x);
      box.y = y;
      x += box.width + BOX.gapX;
      rowOf.set(box.id, { gap, buses });
    });
    y += BOX.height;
  });
  return { boxes: sized.flat(), rowOf, width: Math.round(width), height: y + BOX.pad };
}

/**
 * The layout of a graph.
 *
 * @param {HeritageGraph} graph
 * @param {TextMeasure} [measure] The text widths; an estimate when not given.
 * @param {number} [room] The width of the card: a wider diagram puts its rows at the left edge,
 *   so that the top of the tree is in view at the start of the scroll.
 * @returns {HeritageLayout}
 */
export function layoutHeritage(graph, measure = estimateText, room = Infinity) {
  const rows = rowsOf(graph.nodes);
  const ids = new Set(graph.nodes.map((node) => node.id));
  const links = graph.links.filter((link) => ids.has(link.from) && ids.has(link.to));
  const centred = placeBoxes(rows, links, measure, false);
  const { boxes, rowOf, width, height } = centred.width > room ? placeBoxes(rows, links, measure, true) : centred;
  const paths = layoutLinks(links, new Map(boxes.map((box) => [box.id, box])), rowOf);
  return { boxes, paths, width, height };
}
