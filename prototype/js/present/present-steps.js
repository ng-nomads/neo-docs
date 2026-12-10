// @ts-check
/*
 * Step-through in presentation mode. Step 1 shows every note at rest. Each next step makes one
 * note, its arrow and its title active (blue) and dims the others. The step line reads
 * "3 / 7 · Pick a field style" in plain text.
 */
import { $, $$ } from '../core/dom.js';
import { state } from '../core/library-state.js';
import { go } from '../shell/app.js';
import { setNoteActive } from '../stage/wires/wires.js';
import { orderedEntries } from '../navigation/model/nav-model.js';

const STEPS = { index: 0 };

const stepNotes = (stage) => $$('.note', stage);

/**
 * Goes to the first step of the presentation.
 *
 * @param {HTMLElement} stage
 * @returns {void}
 */
export function startSteps(stage) {
  STEPS.index = 0;
  showStep(stage);
}

/**
 * Moves the presentation by some steps, within the first and last step.
 *
 * @param {number} delta Steps to move: +1 is next, -1 is back.
 * @returns {void}
 */
export function moveStep(delta) {
  const stage = $('#present .stage');
  if (!stage) return;
  const count = stepNotes(stage).length + 1;
  STEPS.index = Math.max(0, Math.min(count - 1, STEPS.index + delta));
  showStep(stage);
}

/** Marks the note of the current step (`is-step` keeps it active while the pointer moves). */
function showStep(stage) {
  const notes = stepNotes(stage);
  const current = STEPS.index > 0 ? notes[STEPS.index - 1] : null;
  notes.forEach((note) => {
    const isStep = note === current;
    note.classList.toggle('is-step', isStep);
    setNoteActive(stage, note, isStep);
  });
  stage.classList.toggle('is-stepping', !!current);
  const line = $('#presentStep');
  if (line) line.textContent = `${STEPS.index + 1} / ${notes.length + 1} · ${current ? current.getAttribute('aria-label') : 'All parts'}`;
  const back = $('[data-present="back"]'), next = $('[data-present="next"]');
  if (back) back.disabled = STEPS.index === 0;
  if (next) next.disabled = STEPS.index === notes.length;
}

/** The entries in the order of the header menu: group by group. */
function navigationOrder() {
  return orderedEntries();
}

/**
 * Presents the next (+1) or the previous (-1) component of the header menu.
 *
 * @param {number} delta
 * @returns {void}
 */
export function presentSibling(delta) {
  const order = navigationOrder();
  const index = order.findIndex((entry) => entry.id === state.id);
  const next = order[(index + delta + order.length) % order.length];
  if (next) go(next.id, 'present');
}
