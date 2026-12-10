// @ts-check
/*
 * neo-docs dev only. Moving a note in edit mode: drag it with the pointer, or focus it and use
 * the arrow keys (8 px; Shift: 40 px). Double-click puts a note back at its automatic position.
 * The controls in the notes are inert in edit mode, so a drag never changes a value.
 * Each finished drag and each key press is one undo step.
 */
/** A pointer must move this far (page px) before a press becomes a drag. */
import { autoRectOf, fitOffset, keyStepOf, offsetLimitsOf, offsetOrZero } from './edit-geometry.js';
import {
  announce, copyOffsets, draftOf, placeNote, pushUndo, resetNote, sameOffsets, showDraftState,
} from './edit-state.js';
import { stageScale } from '../part-box.js';

const DRAG_START = 3;

function startDrag(draft, note, event) {
  const key = note.dataset.noteKey;
  const offset = offsetOrZero(draft.offsets[key]);
  const autoRect = autoRectOf(draft.stage, note, offset);
  return {
    key, note, pointerId: event.pointerId, x: event.clientX, y: event.clientY, offset,
    limits: offsetLimitsOf(draft.stage, autoRect), before: copyOffsets(draft.offsets), isMoving: false,
  };
}

function moveDrag(draft, drag, event) {
  const scale = stageScale(draft.stage);
  const moveX = event.clientX - drag.x, moveY = event.clientY - drag.y;
  if (!drag.isMoving && Math.hypot(moveX, moveY) < DRAG_START) return;
  if (!drag.isMoving) { drag.isMoving = true; drag.note.classList.add('is-dragging'); }
  const wanted = { dx: drag.offset.dx + moveX / scale, dy: drag.offset.dy + moveY / scale };
  placeNote(draft, drag.key, fitOffset(wanted, drag.limits));
}

function endDrag(draft, drag) {
  drag.note.classList.remove('is-dragging');
  if (!drag.isMoving) return;
  draft.lastKey = drag.key;
  if (!sameOffsets(drag.before, draft.offsets)) pushUndo(draft, drag.before);
  const offset = offsetOrZero(draft.offsets[drag.key]);
  announce(draft, `${drag.note.getAttribute('aria-label')} moved to ${offset.dx}, ${offset.dy} px from its automatic position.`);
  showDraftState(draft);
}

function bindPointerDrag(stage) {
  let drag = null;
  stage.addEventListener('pointerdown', (event) => {
    const draft = draftOf(stage);
    const note = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.note'));
    if (!draft || !note || event.button !== 0 || draft.isSaving) return;
    event.preventDefault();
    note.focus({ preventScroll: true });
    drag = startDrag(draft, note, event);
    note.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    const draft = draftOf(stage);
    if (draft && drag && event.pointerId === drag.pointerId) moveDrag(draft, drag, event);
  });
  const finish = (event) => {
    const draft = draftOf(stage);
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (draft) endDrag(draft, drag);
    drag = null;
  };
  stage.addEventListener('pointerup', finish);
  stage.addEventListener('pointercancel', finish);
}

/** Arrow keys move the focused note by one grid step. */
function onNoteKey(stage, event) {
  const draft = draftOf(stage);
  const note = event.target.closest && event.target.closest('.note');
  const step = keyStepOf(event);
  if (!draft || !note || !step || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  const key = note.dataset.noteKey;
  const offset = offsetOrZero(draft.offsets[key]);
  const limits = offsetLimitsOf(stage, autoRectOf(stage, note, offset));
  const next = fitOffset({ dx: offset.dx + step[0], dy: offset.dy + step[1] }, limits);
  if (next.dx === offset.dx && next.dy === offset.dy) { announce(draft, 'The note is at the edge of the stage.'); return; }
  pushUndo(draft);
  draft.lastKey = key;
  placeNote(draft, key, next);
  announce(draft, `${note.getAttribute('aria-label')}: ${next.dx}, ${next.dy} px.`);
}

/**
 * Lets the user move the notes of the stage with the pointer and the keys.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindNoteMoves(stage) {
  bindPointerDrag(stage);
  stage.addEventListener('keydown', (event) => onNoteKey(stage, event));
  stage.addEventListener('dblclick', (event) => {
    const draft = draftOf(stage);
    const note = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.note'));
    if (draft && note) resetNote(draft, note.dataset.noteKey);
  });
  stage.addEventListener('focusin', (event) => {
    const draft = draftOf(stage);
    if (draft && /** @type {HTMLElement} */ (event.target).closest('.note')) showDraftState(draft);
  });
}
