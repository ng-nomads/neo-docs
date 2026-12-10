// @ts-check
/*
 * The layout of the composition diagram: three columns: the users (grouped), the entity, and
 * what it encompasses (grouped). A group has a heading line and its boxes under it. The children
 * of an open member come right under it in the same column, indented, with a short elbow line,
 * so opening a node makes the diagram taller, never wider. The entity is centred on the shorter
 * side, so each bus ends at its last line. Lines are orthogonal, with the arrow at the used end
 * and a short label in the gap (a child's box names its relation). The boxes of a column line up on the outer edge. No DOM.
 */
import { BOX, boxText, boxWidth, fitText } from '../heritage/heritage-layout.js';
import { accessWord, edgeWords } from '../inventory/relation-words.js';

/** @typedef {import('./composition-graph.js').CompositionGraph} CompositionGraph */
/** @typedef {import('./composition-graph.js').MemberGroup} MemberGroup */
/** @typedef {import('./composition-graph.js').Member} Member */
/** @typedef {import('../heritage/heritage-layout.js').TextMeasure} TextMeasure */
/** @typedef {import('../diagram/svg-parts.js').DrawBox & { side: string, member?: Member, moreKey?: string, moreCount?: number }} PlacedBox */
/** @typedef {{ path: string, style: string, label: string, words: string, labelX: number, labelY: number, anchor: 'start' | 'end', from: string, to: string }} PlacedLine */
/** @typedef {{ text: string, x: number, y: number }} PlacedText */

/** Sizes in px: the gap between columns holds the line labels; `indent`: the shift of a child box. */
export const COLUMNS = { gap: 150, rowGap: 12, groupGap: 20, heading: 24, title: 32, bend: 28, control: 10, indent: 32 };

/**
 * The label of a line: the first relation in words (the line's title gives all of them).
 *
 * @param {string[]} types
 * @returns {string}
 */
export const lineLabel = (types) => edgeWords(types[0]);

/**
 * A box for a member, the entity or a "+N more" control, at x 0 (the column sets x).
 *
 * @param {string} id
 * @param {import('../inventory/inventory-index.js').GraphNode | null} node
 * @param {string} role
 * @param {string} side
 * @param {TextMeasure} measure
 * @param {{ member?: Member, moreKey?: string, moreCount?: number, parentId?: string }} [extra]
 * @returns {PlacedBox & { parentId?: string }}
 */
function sizedBox(id, node, role, side, measure, extra = {}) {
  const text = role === 'more' ? { name: `+${extra.moreCount} more`, meta: 'Show all' } : fitText(boxText({ id, node, level: 0, role: 'child' }), measure);
  return { id, node, role, side, ...text, width: boxWidth(text, measure), height: BOX.height, x: 0, y: 0, ...extra };
}

/** The boxes of an open member's children (and its "+N more"), in order. */
function childBoxes(box, side, measure) {
  const children = box.member.children.map((child) => {
    const placed = sizedBox(child.id, child.node, 'child', side, measure, { member: child, parentId: box.id });
    const words = edgeWords(child.types[0]);
    placed.meta = `${words.charAt(0).toUpperCase()}${words.slice(1)} · ${child.node.isExternal ? child.node.package : accessWord(child.node)}`;
    placed.width = boxWidth(placed, measure);
    return placed;
  });
  const moreKey = `more:child:${side}:${box.id}`;
  if (box.member.hiddenChildren) children.push(sizedBox(moreKey, null, 'more', side, measure, { moreKey, moreCount: box.member.hiddenChildren, parentId: box.id }));
  return children;
}

/**
 * The boxes of one side, stacked in groups, each open member followed by its children.
 *
 * @param {MemberGroup[]} groups
 * @param {'left' | 'right'} side
 * @param {TextMeasure} measure
 */
function stackSide(groups, side, measure) {
  const boxes = [];
  const headings = [];
  let y = COLUMNS.title;
  const place = (box) => { box.y = y; boxes.push(box); y += BOX.height + COLUMNS.rowGap; };
  groups.forEach((group) => {
    headings.push({ text: group.label, y: y + 15 });
    y += COLUMNS.heading;
    const entries = group.members.map((member) => sizedBox(member.id, member.node, 'member', side, measure, { member }));
    if (group.hiddenCount) entries.push(sizedBox(`more:${group.key}`, null, 'more', side, measure, { moreKey: `more:${group.key}`, moreCount: group.hiddenCount }));
    entries.forEach((box) => {
      place(box);
      if (box.member && box.member.isOpen) childBoxes(box, side, measure).forEach(place);
    });
    y += COLUMNS.groupGap - COLUMNS.rowGap;
  });
  return { boxes, headings, bottom: y };
}

/** The width of a column: the widest box, and a child box with its indent. */
const columnWidth = (boxes) => boxes.reduce((most, box) => Math.max(most, box.width + (box.parentId ? COLUMNS.indent : 0)), 0);

/**
 * Sets x and the width of the boxes of a column: members at full width, children indented on the
 * inner side (towards the entity) so that the outer edge stays straight.
 */
function placeColumn(boxes, x, width, side) {
  boxes.forEach((box) => {
    box.width = box.parentId ? width - COLUMNS.indent : width;
    box.x = box.parentId && side === 'right' ? x + COLUMNS.indent : x;
  });
}

/**
 * The height that the entity is centred in: the members of the shorter side that has members.
 */
function rootSpan(left, right) {
  const spanOf = (side) => {
    const members = side.boxes.filter((box) => !box.parentId);
    return members.length ? members[members.length - 1].y + BOX.height - members[0].y : Infinity;
  };
  const span = Math.min(spanOf(left), spanOf(right));
  return Number.isFinite(span) ? span : BOX.height;
}

/** A line between a member and the entity, with its label near the member. */
function memberLine(member, root, isRight) {
  const [fromBox, toBox] = isRight ? [root, member] : [member, root];
  const startX = fromBox.x + fromBox.width;
  const startY = fromBox.y + BOX.height / 2;
  const endY = toBox.y + BOX.height / 2;
  const bendX = isRight ? startX + COLUMNS.bend : toBox.x - COLUMNS.bend;
  const path = startY === endY ? `M${startX} ${startY} H${toBox.x}` : `M${startX} ${startY} H${bendX} V${endY} H${toBox.x}`;
  return {
    path, style: member.member.style, label: lineLabel(member.member.types), words: member.member.types.map(edgeWords).join(', '),
    anchor: /** @type {'start' | 'end'} */ (isRight ? 'end' : 'start'), labelX: isRight ? toBox.x - 14 : startX + 10,
    labelY: (isRight ? endY : startY) - 7, from: fromBox.id, to: toBox.id,
  };
}

/** The elbow line of a child: from the bottom of its member down to the child. The child's meta line names the relation. */
function childLine(child, parent, isRight) {
  const elbowX = isRight ? parent.x + COLUMNS.indent / 2 : parent.x + parent.width - COLUMNS.indent / 2;
  const childY = child.y + BOX.height / 2;
  const childEdge = isRight ? child.x : child.x + child.width;
  const path = isRight ? `M${elbowX} ${parent.y + BOX.height} V${childY} H${childEdge}` : `M${childEdge} ${childY} H${elbowX} V${parent.y + BOX.height}`;
  return {
    path, style: child.member.style, label: '', words: child.member.types.map(edgeWords).join(', '),
    anchor: /** @type {'start' | 'end'} */ ('start'), labelX: 0, labelY: 0, from: isRight ? parent.id : child.id, to: isRight ? child.id : parent.id,
  };
}

/** The lines of one side. */
function sideLines(side, root, isRight) {
  const byId = new Map(side.boxes.filter((box) => !box.parentId).map((box) => [box.id, box]));
  return side.boxes.filter((box) => box.member).map((box) => (box.parentId ? childLine(box, byId.get(box.parentId), isRight) : memberLine(box, root, isRight)));
}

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
