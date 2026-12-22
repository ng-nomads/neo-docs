// @ts-check
/*
 * The boxes of the composition diagram: the sized boxes, the stacked columns of the two sides,
 * and the x, width and centring of the columns. No DOM.
 */
import { BOX, boxText, boxWidth, fitText } from '../heritage/heritage-layout.js';
import { accessWord, edgeWords } from '../inventory/relation-words.js';

/** @typedef {import('./composition-graph.js').MemberGroup} MemberGroup */
/** @typedef {import('./composition-graph.js').Member} Member */
/** @typedef {import('../heritage/heritage-layout.js').TextMeasure} TextMeasure */
/** @typedef {import('../diagram/svg-parts.js').DrawBox & { side: string, member?: Member, moreKey?: string, moreCount?: number }} PlacedBox */

/** Sizes in px: the gap between columns holds the line labels; `indent`: the shift of a child box. */
export const COLUMNS = { gap: 150, rowGap: 12, groupGap: 20, heading: 24, title: 32, bend: 28, control: 10, indent: 32 };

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
export function sizedBox(id, node, role, side, measure, extra = {}) {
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
export function stackSide(groups, side, measure) {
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
export const columnWidth = (boxes) => boxes.reduce((most, box) => Math.max(most, box.width + (box.parentId ? COLUMNS.indent : 0)), 0);

/**
 * Sets x and the width of the boxes of a column: members at full width, children indented on the
 * inner side (towards the entity) so that the outer edge stays straight.
 */
export function placeColumn(boxes, x, width, side) {
  boxes.forEach((box) => {
    box.width = box.parentId ? width - COLUMNS.indent : width;
    box.x = box.parentId && side === 'right' ? x + COLUMNS.indent : x;
  });
}

/**
 * The height that the entity is centred in: the members of the shorter side that has members.
 */
export function rootSpan(left, right) {
  const spanOf = (side) => {
    const members = side.boxes.filter((box) => !box.parentId);
    return members.length ? members[members.length - 1].y + BOX.height - members[0].y : Infinity;
  };
  const span = Math.min(spanOf(left), spanOf(right));
  return Number.isFinite(span) ? span : BOX.height;
}
