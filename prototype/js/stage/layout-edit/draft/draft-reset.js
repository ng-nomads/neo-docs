// @ts-check
/*
 * Undo and reset steps of the layout draft, and the note that Reset acts on.
 */
import { announce } from '../edit-status.js';
import { noteByKey, placeAll, pushUndo, storeNoteLayout } from './draft-store.js';

/** @typedef {import('./draft-store.js').EditDraft} EditDraft */
/** @typedef {import('./offset-copy.js').NoteOffsets} NoteOffsets */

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
