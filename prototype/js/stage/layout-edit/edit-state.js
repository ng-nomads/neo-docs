// @ts-check
/*
 * neo-docs dev only. The draft of the layout editor: one stage at a time is in edit mode.
 * The draft holds the note layouts at the start (for Cancel), the current layouts, and the undo
 * steps (a copy of the layouts before each change). A note layout is its offset plus its wire
 * settings (wire-edit/). Every change moves the note at once and draws the wires again in the
 * next frame.
 */
import { $$ } from '../../core/dom.js';
import { applyNoteOffsets, savedOffsetsOf, setNoteOffset } from '../note-layout/saved-offsets.js';
import { drawWires } from '../wires/wires.js';
import { announce, showDraftState } from './edit-status.js';

export { announce, showDraftState };

/**
 * The edit draft: one stage in edit mode.
 * @typedef {object} EditDraft
 * @property {HTMLElement} stage The .stage element.
 * @property {Entry} entry The component.
 * @property {NoteOffsets} start The offsets at the start (for Cancel).
 * @property {NoteOffsets} offsets The current offsets.
 * @property {NoteOffsets[]} undo The offsets before each change.
 * @property {string} lastKey The key of the note moved last.
 * @property {number} wireFrame The id of the animation frame that draws the wires, or 0.
 * @property {boolean} isSaving True while the draft is saved.
 */

/** @typedef {import('../note-layout/saved-offsets.js').NoteOffsets} NoteOffsets */

export const LAYOUT_EDIT = { draft: null };

/**
 * Makes a deep copy of the offsets.
 *
 * @param {NoteOffsets} offsets The offsets of the notes.
 * @returns {NoteOffsets} The copy.
 */
export const copyOffsets = (offsets) => JSON.parse(JSON.stringify(offsets));
/**
 * Tells if two sets of offsets are equal.
 *
 * @param {NoteOffsets} a The first offsets.
 * @param {NoteOffsets} b The second offsets.
 * @returns {boolean} True when they are equal.
 */
export const sameOffsets = (a, b) => stableText(a) === stableText(b);

/** JSON with the keys of every object sorted, so the key order does not count. */
function stableText(value) {
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableText(value[key])}`).join(',')}}`;
}

/**
 * Makes a new edit draft from the saved layout of the component.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 * @returns {EditDraft} The draft.
 */
export function newDraft(stage, entry) {
  const start = copyOffsets(savedOffsetsOf(entry));
  return { stage, entry, start, offsets: copyOffsets(start), undo: [], lastKey: '', wireFrame: 0, isSaving: false };
}

/**
 * The draft of this stage, or null when the stage is not in edit mode.
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {EditDraft | null} The draft.
 */
export const draftOf = (stage) => (LAYOUT_EDIT.draft && LAYOUT_EDIT.draft.stage === stage ? LAYOUT_EDIT.draft : null);

const noteByKey = (draft, key) => $$('.note', draft.stage).find((note) => note.dataset.noteKey === key) || null;

function redrawWiresSoon(draft) {
  if (draft.wireFrame) return;
  draft.wireFrame = requestAnimationFrame(() => { draft.wireFrame = 0; drawWires(draft.stage); });
}

/**
 * Sets the whole layout of one note in the draft (no undo step). A layout with no offset and no
 * wire settings, or null, makes the note and its wire automatic again.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @param {import('../note-layout/saved-offsets.js').NoteLayout | null} layout The new layout, or null.
 */
export function storeNoteLayout(draft, key, layout) {
  const hasWire = !!layout && !!layout.wire && Object.keys(layout.wire).length > 0;
  if (layout && (layout.dx || layout.dy || hasWire)) {
    draft.offsets[key] = { dx: layout.dx || 0, dy: layout.dy || 0, ...(hasWire ? { wire: layout.wire } : {}) };
  } else {
    delete draft.offsets[key];
  }
  const note = noteByKey(draft, key);
  if (note) setNoteOffset(note, draft.offsets[key]);
  redrawWiresSoon(draft);
  showDraftState(draft);
}

/**
 * Moves one note in the draft (no undo step); its wire settings stay. An offset of 0, 0 puts the note at its automatic position.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @param {{ dx: number, dy: number } | null} offset The new offset, or null.
 */
export function placeNote(draft, key, offset) {
  const wire = draft.offsets[key] && draft.offsets[key].wire;
  storeNoteLayout(draft, key, { dx: offset ? offset.dx : 0, dy: offset ? offset.dy : 0, wire });
}

/**
 * Keeps the offsets before a change, so Undo can go back one step.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {NoteOffsets} [before] The offsets to keep. Default: the current offsets.
 */
export function pushUndo(draft, before = draft.offsets) {
  draft.undo.push(copyOffsets(before));
}

/** Puts every note of the draft at `offsets`. */
function placeAll(draft, offsets) {
  draft.offsets = copyOffsets(offsets);
  applyNoteOffsets(draft.stage, draft.offsets);
  redrawWiresSoon(draft);
  showDraftState(draft);
}

/**
 * Goes back one undo step.
 *
 * @param {EditDraft} draft The edit draft.
 */
export function undoStep(draft) {
  if (!draft.undo.length) return;
  placeAll(draft, draft.undo.pop());
  announce(draft, 'Undone.');
}

/**
 * The note that Reset note and Reset arrow act on: the focused note (or the note of the focused
 * arrow handle), else the note changed last.
 *
 * @param {EditDraft} draft The edit draft.
 * @returns {string} The note key, or ''.
 */
export function currentNoteKey(draft) {
  const active = document.activeElement;
  const focused = active && /** @type {HTMLElement | null} */ (active.closest('.note, [data-grip-key]'));
  if (focused && draft.stage.contains(focused)) return focused.dataset.noteKey || focused.dataset.gripKey;
  return draft.lastKey;
}

/**
 * Moves one note back to its automatic position, and its arrow back to the automatic route.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} [key] The note key. Default: the current note.
 */
export function resetNote(draft, key = currentNoteKey(draft)) {
  if (!key || !draft.offsets[key]) return;
  pushUndo(draft);
  storeNoteLayout(draft, key, null);
  announce(draft, `${noteTitleOf(draft, key)} and its arrow are back at their automatic positions.`);
}

/**
 * Moves every note back to its automatic position.
 *
 * @param {EditDraft} draft The edit draft.
 */
export function resetAll(draft) {
  if (!Object.keys(draft.offsets).length) return;
  pushUndo(draft);
  placeAll(draft, {});
  announce(draft, 'Every note and arrow is back at its automatic position.');
}

/**
 * The title of a note, for the status line.
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} key The note key.
 * @returns {string} The title.
 */
export const noteTitleOf = (draft, key) => (noteByKey(draft, key) || { getAttribute: () => key }).getAttribute('aria-label');
