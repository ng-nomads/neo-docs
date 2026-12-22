// @ts-check
/*
 * neo-docs dev only. The draft of the layout editor: one stage at a time is in edit mode.
 * The draft holds the note layouts at the start (for Cancel), the current layouts, and the undo
 * steps (a copy of the layouts before each change). A note layout is its offset plus its wire
 * settings (wire-edit/). Every change moves the note at once and draws the wires again in the
 * next frame.
 */
import { announce, showDraftState } from './edit-status.js';

export { announce, showDraftState };
export { copyOffsets, sameOffsets } from './draft/offset-copy.js';
export { LAYOUT_EDIT, draftOf, newDraft, placeNote, pushUndo, storeNoteLayout } from './draft/draft-store.js';
export { currentNoteKey, noteTitleOf, resetAll, resetNote, undoStep } from './draft/draft-reset.js';

/** @typedef {import('./draft/draft-store.js').EditDraft} EditDraft */
