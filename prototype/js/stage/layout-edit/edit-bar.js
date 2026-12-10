// @ts-check
/*
 * neo-docs dev only. The "Edit layout" button in the stage foot and the edit bar that takes the
 * place of the foot in edit mode: what to do, how many notes moved, and the actions.
 * Keys: E starts edit mode. In edit mode: Cmd/Ctrl+Z undo, Cmd/Ctrl+S save, Esc cancel.
 */
import { $, esc, isMac, isTyping } from '../../core/dom.js';
import { BY_ID, state } from '../../core/library-state.js';
import { isStackedStage } from './edit-geometry.js';
import { enterEditMode, leaveEditMode } from './edit-mode.js';
import { draftOf, LAYOUT_EDIT, resetAll, resetNote, undoStep } from './edit-state.js';
import { remeasureStage, saveDraft } from './layout-save.js';
import { resetArrow } from './wire-edit/wire-draft.js';

const EDIT_ACTIONS = [
  { name: 'undo', label: 'Undo', icon: 'undo', keys: isMac ? '⌘Z' : 'Ctrl+Z', shortcut: 'Meta+Z Control+Z' },
  { name: 'reset-note', label: 'Reset note', icon: 'restart_alt', title: 'Puts the focused or last changed note and its arrow back at their automatic positions. Double-click a note does the same.' },
  { name: 'reset-arrow', label: 'Reset arrow', icon: 'north_east', title: 'Puts the arrow of the focused or last changed note back on its automatic route. Double-click an arrow handle does the same.' },
  { name: 'reset-all', label: 'Reset all', icon: 'layers_clear', title: 'Puts every note back at its automatic position.' },
  { name: 'remeasure', label: 'Re-measure', icon: 'straighten', title: 'Measures the component parts again and draws the wires again. Use it when the first drawing measured too early.' },
];

function editButtonHtml() {
  return `<button class="foot-tool" type="button" data-act="edit-layout" aria-keyshortcuts="E" title="Move the notes and save their positions (E)">
    <span class="ms" aria-hidden="true">open_with</span>Edit layout</button>`;
}

function editActionHtml(action) {
  const title = action.title || `${action.label} (${action.keys})`;
  const shortcut = action.shortcut ? ` aria-keyshortcuts="${action.shortcut}"` : '';
  return `<button class="foot-tool" type="button" data-edit="${action.name}" title="${esc(title)}"${shortcut}>
    <span class="ms" aria-hidden="true">${action.icon}</span>${action.label}</button>`;
}

function editBarHtml(stage) {
  const hintId = `edit-hint-${stage.dataset.scope}`;
  return `<div class="edit-bar" role="toolbar" aria-label="Layout editing" hidden>
    <span class="edit-bar-start"><span class="edit-bar-title">Edit layout</span>
      <span class="edit-bar-count" data-edit-count></span>
      <span class="edit-bar-status" id="${hintId}">Drag a note or an arrow handle, or focus it and use the arrow keys. Notes snap to 8 px; an arrow tip stays on its part.</span>
      <span class="edit-bar-status" data-edit-status role="status" aria-live="polite"></span></span>
    <span class="edit-bar-tools">${EDIT_ACTIONS.map(editActionHtml).join('')}
      <span class="edit-bar-gap" aria-hidden="true"></span>
      <button class="foot-tool" type="button" data-edit="cancel" aria-keyshortcuts="Escape" title="Leave edit mode without saving (Esc)">Cancel</button>
      <button class="foot-tool is-save" type="button" data-edit="save" title="Save the positions to the layout file (${isMac ? '⌘S' : 'Ctrl+S'})">Save</button></span>
  </div>`;
}

/**
 * Adds the button and the hidden edit bar to the stage foot.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function addEditControls(stage) {
  const tools = $('.foot-tools', stage);
  const foot = $('.stage-foot', stage);
  if (!tools || !foot || $('[data-act="edit-layout"]', stage)) return;
  const link = $('.foot-link', tools);
  const holder = document.createElement('span');
  holder.innerHTML = editButtonHtml();
  tools.insertBefore(holder.firstElementChild, link);
  foot.insertAdjacentHTML('beforeend', editBarHtml(stage));
}

const EDIT_BAR_ACTIONS = {
  undo: (draft) => undoStep(draft),
  'reset-note': (draft) => resetNote(draft),
  'reset-arrow': (draft) => resetArrow(draft),
  'reset-all': (draft) => resetAll(draft),
  remeasure: (draft) => remeasureStage(draft),
  cancel: (draft) => leaveEditMode(draft, { isSaved: false }),
  save: (draft) => saveDraft(draft),
};

/**
 * Connects the Edit layout button and the edit bar.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function bindEditBar(stage, entry) {
  $('[data-act="edit-layout"]', stage).addEventListener('click', () => enterEditMode(stage, entry));
  $('.edit-bar', stage).addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit]');
    const draft = draftOf(stage);
    if (!button || button.disabled || !draft) return;
    EDIT_BAR_ACTIONS[button.dataset.edit](draft);
  });
}

/** The stage on the page that can go into edit mode (not in presentation mode, not stacked). */
function editableStage() {
  if (state.view === 'present' || state.view === 'pattern') return null;
  const stage = $('#page .stage');
  return stage && $('[data-act="edit-layout"]', stage) && !isStackedStage(stage) ? stage : null;
}

/**
 * Runs before the page keys (capture). In edit mode the editor owns the letter keys, so a page
 * key (g, o, p) cannot leave the page and drop the draft. Arrow keys still reach the notes.
 * /
 *
 * @param {KeyboardEvent} event The key event.
 */
export function onEditKey(event) {
  if (LAYOUT_EDIT.draft && !LAYOUT_EDIT.draft.stage.isConnected) LAYOUT_EDIT.draft = null;
  const draft = LAYOUT_EDIT.draft;
  const isCommand = (event.metaKey || event.ctrlKey) && !event.altKey;
  if (draft && !isCommand && event.key.length === 1 && !isTyping(document.activeElement)) event.stopPropagation();
  if (draft && isCommand && (event.key === 'z' || event.key === 'Z') && !event.shiftKey) { event.preventDefault(); undoStep(draft); return; }
  if (draft && isCommand && (event.key === 's' || event.key === 'S')) { event.preventDefault(); saveDraft(draft); return; }
  if (draft && event.key === 'Escape') { event.preventDefault(); leaveEditMode(draft, { isSaved: false }); return; }
  if (draft || isCommand || event.altKey || isTyping(document.activeElement) || (event.key !== 'e' && event.key !== 'E')) return;
  const stage = editableStage();
  if (stage) { event.preventDefault(); enterEditMode(stage, BY_ID.get(state.id)); }
}
