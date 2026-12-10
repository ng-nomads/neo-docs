// @ts-check
/*
 * Keys and buttons of presentation mode, and the key help ("?").
 * Keys never act while the presenter types in a note field, uses a choice or an open list.
 */
import { $, esc, isTyping } from '../core/dom.js';
import { state } from '../core/library-state.js';
import { exitPresent, toggleFullscreen, wakePresentBar } from './present-mode.js';
import { moveStep, presentSibling } from './present-steps.js';
import { BOX_MODEL, setBoxModel } from '../stage/layers/inspector.js';

const PRESENT_KEYS = [
  ['→ or Space', 'Next part'],
  ['←', 'Previous part'],
  ['Shift →  /  Shift ←', 'Next or previous component'],
  ['B', 'Box model on or off'],
  ['F', 'Full screen on or off'],
  ['?', 'Show or hide these keys'],
  ['Esc', 'Stop presenting'],
];

/**
 * Draws the dialog that lists the keys of presentation mode.
 *
 * @returns {string} HTML.
 */
export function presentHelpHtml() {
  const rows = PRESENT_KEYS.map(([key, what]) => `<dt><kbd>${esc(key)}</kbd></dt><dd>${esc(what)}</dd>`).join('');
  return `<div class="present-help" id="presentHelp" role="dialog" aria-label="Presentation keys" hidden>
    <h2>Keys</h2><dl>${rows}</dl></div>`;
}

function togglePresentHelp(isOpen) {
  const help = $('#presentHelp');
  if (!help) return;
  help.hidden = isOpen === undefined ? !help.hidden : !isOpen;
  $('[data-present="help"]')?.setAttribute('aria-expanded', String(!help.hidden));
}

const PRESENT_ACTIONS = {
  back: () => moveStep(-1),
  next: () => moveStep(1),
  fullscreen: () => toggleFullscreen(),
  help: () => togglePresentHelp(),
  exit: () => exitPresent(),
};

/**
 * Makes the buttons of the presentation bar work.
 *
 * @param {{ addEventListener(type: 'click', listener: (event: MouseEvent & { target: any }) => void): void }} layer The presentation layer.
 * @returns {void}
 */
export function bindPresentBar(layer) {
  layer.addEventListener('click', (event) => {
    const button = event.target.closest('[data-present]');
    if (button) { PRESENT_ACTIONS[button.dataset.present](); return; }
    if (event.target.closest('.present-bar [data-act="box-model"]')) setBoxModel(!BOX_MODEL.isOn);
  });
}

/** True when a key belongs to the control that has focus (a field, a choice, an open list). */
function isKeyForControl(event) {
  const target = event.target;
  if (isTyping(target)) return true;
  if (target.closest && target.closest('[role=radio], .sel')) return true;
  return !!$('.sel-btn[aria-expanded="true"]');
}

/** Space presses a focused button (a switch in a note); on the page it means "next". */
const isButtonFocus = (target) => !!(target.closest && target.closest('button, [role=switch]'));

function onPresentKey(event) {
  if (state.view !== 'present' || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  if (key === 'Escape') {
    if ($('.sel-btn[aria-expanded="true"]')) return;
    event.preventDefault();
    if ($('#presentHelp') && !$('#presentHelp').hidden) togglePresentHelp(false); else exitPresent();
    return;
  }
  if (isKeyForControl(event)) return;
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    event.preventDefault();
    const delta = key === 'ArrowRight' ? 1 : -1;
    if (event.shiftKey) presentSibling(delta); else moveStep(delta);
  } else if (key === ' ' && !isButtonFocus(event.target)) { event.preventDefault(); moveStep(event.shiftKey ? -1 : 1); }
  else if (key === 'b' || key === 'B') setBoxModel(!BOX_MODEL.isOn);
  else if (key === 'f' || key === 'F') toggleFullscreen();
  else if (key === '?') togglePresentHelp();
  else return;
  wakePresentBar();
}
/**
 * Starts to listen for the keys of presentation mode.
 *
 * @returns {void}
 */
export function startPresentKeys() {
  document.addEventListener('keydown', onPresentKey);
}
