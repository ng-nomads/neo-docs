// @ts-check
/*
 * neo-docs dev only. The layout editor of the stage (the dev server loads this folder; a build
 * never has it, and the build check fails when it finds it).
 * Edit mode: the notes get a dashed outline and a move cursor, they can take focus, and their
 * controls are inert, so a drag never changes a value. Each arrow gets handles for its start,
 * bend and tip (wire-edit/). The stage foot shows the edit bar.
 * Leaving: Save keeps the draft (the server writes the layout file), Cancel puts the notes back
 * where they were when edit mode started. Not in presentation mode, not on a stacked stage.
 */
import { $, $$ } from '../../core/dom.js';
import { BY_ID, state } from '../../core/library-state.js';
import { addEditControls, bindEditBar, onEditKey } from './edit-bar.js';
import { isStackedStage } from './edit-geometry.js';
import { announce, LAYOUT_EDIT, newDraft, showDraftState } from './edit-state.js';
import { bindNoteMoves } from './note-drag.js';
import { applyNoteOffsets, applySavedOffsets, STAGE_ADDONS } from '../note-layout/saved-offsets.js';
import { toggleSelect } from '../notes/select-list.js';
import { redrawStage } from '../stage.js';
import { setNoteActive } from '../wires/wires.js';
import { bindWireMoves } from './wire-edit/wire-drag.js';
import { bindWireGrips, showWireGrips } from './wire-edit/wire-grips.js';

const MOVE_HELP = 'Movable note. Arrow keys move it by 8 px, Shift + arrow by 40 px. Double-click or Reset note puts it and its arrow back. Its arrow handles follow the notes in the tab order.';

function markNotesMovable(stage, isOn) {
  const hint = $('.edit-bar [id^="edit-hint-"]', stage);
  $$('.note', stage).forEach((note) => {
    $$('.ctl, .sel', note).forEach((control) => { control.inert = isOn; });
    if (isOn) {
      note.tabIndex = 0;
      note.setAttribute('aria-roledescription', 'movable note');
      note.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight');
      note.title = MOVE_HELP;
      if (hint) note.setAttribute('aria-describedby', hint.id);
    } else {
      ['tabindex', 'aria-roledescription', 'aria-keyshortcuts', 'title', 'aria-describedby'].forEach((name) => note.removeAttribute(name));
    }
  });
}

function showEditBar(stage, isOn) {
  stage.classList.toggle('is-editing', isOn);
  $('.edit-bar', stage).hidden = !isOn;
}

/**
 * Puts the stage in edit mode.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function enterEditMode(stage, entry) {
  if (LAYOUT_EDIT.draft || !entry || isStackedStage(stage)) return;
  $$('.sel-btn[aria-expanded="true"]', stage).forEach((button) => toggleSelect(button.closest('.sel'), false));
  const draft = newDraft(stage, entry);
  LAYOUT_EDIT.draft = draft;
  showEditBar(stage, true);
  markNotesMovable(stage, true);
  showWireGrips(stage, true);
  showDraftState(draft);
  announce(draft, 'Edit mode. Drag a note or an arrow handle, or focus it and use the arrow keys.');
  const first = $('.note', stage);
  if (first) first.focus({ preventScroll: true });
}

/**
 * Leaves edit mode. Not saved: the notes go back to where they were at the start.
 *
 * @param {import('./edit-state.js').EditDraft} draft The edit draft.
 * @param {{ isSaved: boolean }} options `isSaved` is true when the draft was saved.
 */
export function leaveEditMode(draft, { isSaved }) {
  const { stage } = draft;
  if (!isSaved) applyNoteOffsets(stage, draft.start);
  else applySavedOffsets(stage, draft.entry);
  cancelAnimationFrame(draft.wireFrame);
  LAYOUT_EDIT.draft = null;
  markNotesMovable(stage, false);
  showWireGrips(stage, false);
  $$('.note', stage).forEach((note) => !note.matches(':hover') && setNoteActive(stage, note, false));
  showEditBar(stage, false);
  redrawStage(stage);
  const button = $('[data-act="edit-layout"]', stage);
  if (button) button.focus({ preventScroll: true });
}

/** Adds the editor to a stage on a page (not the presentation). */
function attachLayoutEditor(stage, entry) {
  if (!stage || stage.dataset.scope === 'show' || !$('.stage-foot', stage)) return;
  if (LAYOUT_EDIT.draft && !LAYOUT_EDIT.draft.stage.isConnected) LAYOUT_EDIT.draft = null;
  addEditControls(stage);
  bindEditBar(stage, entry);
  bindNoteMoves(stage);
  bindWireGrips(stage);
  bindWireMoves(stage);
}

document.addEventListener('keydown', onEditKey, true);
STAGE_ADDONS.push(attachLayoutEditor);
// js/main.js ran first and rendered the page: add the editor to the stage that is there.
$$('#page .stage').forEach((stage) => attachLayoutEditor(stage, BY_ID.get(state.id)));
