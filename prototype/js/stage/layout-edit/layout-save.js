// @ts-check
/*
 * neo-docs dev only. Save sends the offsets of the moved notes of one component to the dev
 * server (POST /__neo-docs/layout). The server writes the layout file and then sends an
 * `update` event, and dev-reload.js loads data/layout.js again in place.
 * Re-measure asks the preview for new part rects and draws the stage again. Saved offsets are
 * from the automatic note positions, not from part rects, so a re-measure does not move notes.
 */
import { $ } from '../../core/dom.js';
import { leaveEditMode } from './edit-mode.js';
import { announce, showDraftState } from './edit-state.js';
import { liveSessionOf, postToPreview, releaseFrameTop } from '../live/live-session.js';
import { measureRequestOf } from '../live/part-selectors.js';
import { SAVED_LAYOUT } from '../note-layout/saved-offsets.js';
import { redrawStage, resolveParts } from '../stage.js';

const LAYOUT_SAVE_URL = '/__neo-docs/layout';

async function postLayout(id, notes) {
  const response = await fetch(LAYOUT_SAVE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, notes }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `The dev server answered ${response.status}.`);
  return body.notes || {};
}

/**
 * Saves the draft. On success the shell keeps the new layout and leaves edit mode.
 *
 * @param {import('./edit-state.js').EditDraft} draft The edit draft.
 * @returns {Promise<void>}
 */
export async function saveDraft(draft) {
  if (draft.isSaving) return;
  draft.isSaving = true;
  showDraftState(draft);
  announce(draft, 'Saving…');
  try {
    const notes = await postLayout(draft.entry.id, draft.offsets);
    if (Object.keys(notes).length) SAVED_LAYOUT[draft.entry.id] = notes;
    else delete SAVED_LAYOUT[draft.entry.id];
    draft.isSaving = false;
    leaveEditMode(draft, { isSaved: true });
  } catch (error) {
    draft.isSaving = false;
    showDraftState(draft);
    announce(draft, `Not saved: ${error.message}`);
    const count = $('[data-edit-count]', draft.stage);
    if (count) count.textContent = `Not saved: ${error.message}`;
  }
}

/**
 * Measures the component again: the frame centres again and the preview sends new part rects.
 *
 * @param {import('./edit-state.js').EditDraft} draft The edit draft.
 */
export function remeasureStage(draft) {
  const stage = draft.stage;
  const session = liveSessionOf(stage);
  const center = $('.center[data-live]', stage);
  if (center) center.style.paddingBottom = '';
  if (session) {
    releaseFrameTop(session);
    postToPreview(session, { type: 'measure', ...measureRequestOf(session.entry) });
  }
  resolveParts(stage);
  redrawStage(stage);
  announce(draft, 'Measured again.');
}
