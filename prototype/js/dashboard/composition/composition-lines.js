// @ts-check
/*
 * The lines of the composition diagram: the line from a member to the entity, and the elbow line
 * from an open member to its child. Each line has its label place. No DOM.
 */
import { BOX } from '../heritage/heritage-layout.js';
import { edgeWords } from '../inventory/relation-words.js';
import { COLUMNS } from './composition-boxes.js';

/**
 * The label of a line: the first relation in words (the line's title gives all of them).
 *
 * @param {string[]} types
 * @returns {string}
 */
export const lineLabel = (types) => edgeWords(types[0]);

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
export function sideLines(side, root, isRight) {
  const byId = new Map(side.boxes.filter((box) => !box.parentId).map((box) => [box.id, box]));
  return side.boxes.filter((box) => box.member).map((box) => (box.parentId ? childLine(box, byId.get(box.parentId), isRight) : memberLine(box, root, isRight)));
}
