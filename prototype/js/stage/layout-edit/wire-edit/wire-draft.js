// @ts-check
/*
 * neo-docs dev only. Arrow changes in the edit draft. The wire settings of a note live in its
 * layout next to its offset ({ dx, dy, wire }), so Undo, Cancel, Save and Reset cover them, and a
 * moved note keeps its arrow. Empty fields are dropped, so the layout file keeps only changes.
 */
import { announce, copyOffsets, currentNoteKey, noteTitleOf, pushUndo, sameOffsets, storeNoteLayout } from '../edit-state.js';

/** @typedef {import('../edit-state.js').EditDraft} EditDraft */
/** @typedef {import('../../note-layout/saved-offsets.js').WireEdit} WireEdit */
/**
 * A change to the wire settings. A field set to null goes back to automatic.
 * @typedef {{ tip?: WireEdit['tip'] | null, bend?: WireEdit['bend'] | null, start?: string | null }} WireChange
 */

/**
 * The wire settings of a note in the draft, or {}.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @returns {WireEdit} The settings.
 */
export const wireOfDraft = (draft, key) => (draft.offsets[key] && draft.offsets[key].wire) || {};

/** The settings without empty fields: no tip, no bend of 0, 0, no start. */
function cleanWire(wire) {
  /** @type {WireEdit} */
  const clean = {};
  if (wire.tip) clean.tip = { edge: wire.tip.edge, at: wire.tip.at };
  if (wire.bend && (wire.bend.dx || wire.bend.dy)) clean.bend = { dx: wire.bend.dx, dy: wire.bend.dy };
  if (wire.start) clean.start = wire.start;
  return clean;
}

/**
 * Changes the wire settings of one note (no undo step). The note offset stays.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @param {WireChange} change The fields to change.
 */
export function placeWire(draft, key, change) {
  const layout = draft.offsets[key] || { dx: 0, dy: 0 };
  const wire = cleanWire({ ...wireOfDraft(draft, key), ...change });
  storeNoteLayout(draft, key, { dx: layout.dx, dy: layout.dy, wire });
}

/**
 * Changes the wire settings as one undo step. Nothing happens when the change changes nothing.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @param {WireChange} change The fields to change.
 * @returns {boolean} True when the settings changed.
 */
export function changeWire(draft, key, change) {
  const before = copyOffsets(draft.offsets);
  placeWire(draft, key, change);
  if (sameOffsets(before, draft.offsets)) return false;
  pushUndo(draft, before);
  draft.lastKey = key;
  return true;
}

/**
 * Puts the arrow of one note back on its automatic route (one undo step). The note stays where it is.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} [key] The note key. Default: the current note.
 */
export function resetArrow(draft, key = currentNoteKey(draft)) {
  if (!key || !Object.keys(wireOfDraft(draft, key)).length) return;
  pushUndo(draft);
  draft.lastKey = key;
  placeWire(draft, key, { tip: null, bend: null, start: null });
  announce(draft, `The arrow of ${noteTitleOf(draft, key)} is back on its automatic route.`);
}

/**
 * A short line that says where the arrow is now, for the status line.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @param {string} kind 'tip', 'bend' or 'start'.
 * @returns {string} The line.
 */
export function wireStatusOf(draft, key, kind) {
  const wire = wireOfDraft(draft, key);
  const title = noteTitleOf(draft, key);
  if (kind === 'tip') return wire.tip ? `${title}: arrow tip on the ${wire.tip.edge} edge at ${Math.round(wire.tip.at * 100)}%.` : `${title}: automatic arrow tip.`;
  if (kind === 'bend') return wire.bend ? `${title}: arrow bend ${wire.bend.dx}, ${wire.bend.dy} px.` : `${title}: automatic arrow bend.`;
  return wire.start ? `${title}: the arrow starts on the ${wire.start} side.` : `${title}: the arrow starts on its automatic side.`;
}
