// @ts-check
/*
 * The "Box model" switch in the stage foot, and the hover inspector.
 * Off (the default): the stage shows only the real component, the notes and the arrows. A slot
 * that a doc-only reserve input keeps (hatched, with its caption) still shows, because that input
 * would else change nothing on the stage.
 * On: the backdrop (margin, border, padding with px numbers), the slot outlines, captions and
 * leaders, and the inspector for the element under the pointer.
 * Alt over the component is a quick peek at the inspector only, with the switch off.
 * One state for every stage and both views, kept in localStorage.
 */
import { $, $$ } from '../../core/dom.js';
import { boxModelHtml } from './box-model-layer.js';
import { frameToStage } from './layer-host.js';
import { liveSessionOf } from '../live/live-session.js';
import { redrawStage } from '../stage.js';

const BOX_MODEL_KEY = 'neo-box-model';
export const BOX_MODEL = { isOn: readBoxModelState() };

function readBoxModelState() {
  try { return localStorage.getItem(BOX_MODEL_KEY) === 'on'; } catch { return false; }
}

function saveBoxModelState(isOn) {
  try { localStorage.setItem(BOX_MODEL_KEY, isOn ? 'on' : 'off'); } catch { /* Storage can be blocked; the switch still works. */ }
}

/**
 * Makes the HTML of the Box model switch.
 *
 * @returns {string} The HTML.
 */
export function boxModelToggleHtml() {
  return `<button class="foot-switch" type="button" role="switch" data-act="box-model" aria-checked="${BOX_MODEL.isOn}"
    title="Shows margin, padding and the layout slots. Hold Alt over the component for a quick look.">
    <span class="foot-switch-track" aria-hidden="true"></span>Box model</button>`;
}

/**
 * Sets the switch on every stage, then draws each stage again.
 *
 * @param {boolean} isOn True to show the box model.
 */
export function setBoxModel(isOn) {
  BOX_MODEL.isOn = isOn;
  saveBoxModelState(isOn);
  $$('[data-act="box-model"]').forEach((button) => button.setAttribute('aria-checked', isOn));
  $$('.stage').forEach((stage) => {
    stage.classList.toggle('is-box-model', isOn);
    const session = liveSessionOf(stage);
    if (session && !isOn) session.inspect = null;
    redrawStage(stage);
  });
}

/**
 * Connects the Box model switch of the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindBoxModelToggle(stage) {
  stage.classList.toggle('is-box-model', BOX_MODEL.isOn);
  const button = $('[data-act="box-model"]', stage);
  if (button) button.addEventListener('click', () => setBoxModel(!BOX_MODEL.isOn));
}

/**
 * A new box from the preview: keep it, draw it when the switch is on or Alt is held.
 *
 * @param {import('../live/live-session.js').LiveSession} session The live session.
 * @param {(import('./box-model-layer.js').BoxModel & import('./layer-host.js').StageRect) | null} box The new box, or null.
 * @param {boolean} altKey True when Alt is held.
 */
export function showInspector(session, box, altKey) {
  session.inspect = box && (BOX_MODEL.isOn || altKey) ? box : null;
  drawInspector(session);
}

/**
 * Draws the inspector box of the session, or clears it.
 *
 * @param {import('../live/live-session.js').LiveSession} session The live session.
 */
export function drawInspector(session) {
  const holder = $('.inspect-holder', session.stage);
  if (!holder) return;
  holder.innerHTML = session.inspect ? boxModelHtml(session.inspect, frameToStage(session, session.inspect), 'inspect') : '';
}
