// @ts-check
/*
 * neo-docs dev only. The status of the edit bar: which actions can run (a button is off when it
 * would do nothing), the line that counts the moved notes and changed arrows, and the polite
 * status line for screen readers.
 */
import { $, $$ } from '../../core/dom.js';
import { currentNoteKey, sameOffsets } from './edit-state.js';

/** @typedef {import('./edit-state.js').EditDraft} EditDraft */

/** The line in the edit bar: how many notes moved and arrows changed. */
function countText(draft, isChanged) {
  const layouts = Object.values(draft.offsets);
  const moved = layouts.filter((layout) => layout.dx || layout.dy).length;
  const arrows = layouts.filter((layout) => layout.wire).length;
  if (!layouts.length && !isChanged) return 'Drag a note or an arrow handle, or focus it and use the arrow keys.';
  const arrowText = arrows ? ` · ${arrows} ${arrows === 1 ? 'arrow' : 'arrows'} changed` : '';
  return `${moved} of ${$$('.note', draft.stage).length} notes moved${arrowText}${isChanged ? ' · not saved' : ''}`;
}

/**
 * The edit bar shows what the draft can do: Undo, Reset note, Reset arrow, Reset all and Save are off when they would do nothing.
 *
 * @param {EditDraft} draft The edit draft.
 */
export function showDraftState(draft) {
  const bar = $('.edit-bar', draft.stage);
  if (!bar) return;
  const isChanged = !sameOffsets(draft.offsets, draft.start);
  const current = draft.offsets[currentNoteKey(draft)];
  const enable = (name, isOn) => { const button = $(`[data-edit="${name}"]`, bar); if (button) button.disabled = !isOn || draft.isSaving; };
  enable('undo', draft.undo.length > 0);
  enable('reset-note', !!current);
  enable('reset-arrow', !!current && !!current.wire);
  enable('reset-all', Object.keys(draft.offsets).length > 0);
  enable('save', isChanged);
  enable('cancel', true);
  enable('remeasure', true);
  $('[data-edit-count]', bar).textContent = countText(draft, isChanged);
}

/**
 * Says a short line to screen readers (and shows it in the edit bar).
 *
 * @param {EditDraft} draft The edit draft.
 * @param {string} text The line to say.
 */
export function announce(draft, text) {
  const line = $('[data-edit-status]', draft.stage);
  if (line) line.textContent = text;
}
