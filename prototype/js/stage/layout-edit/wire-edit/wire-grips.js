// @ts-check
/*
 * neo-docs dev only. The arrow handles of edit mode: for each note, a handle at the start of its
 * wire (the side of the note), one at the middle of the curve (the bend) and one at the tip. They
 * are buttons in one layer over the stage, placed again after each wire drawing (`wires-drawn`).
 * The handles of the current note (the note under the pointer or with focus, or its handles) show;
 * the others show only under the pointer or with focus.
 */
import { $, $$, esc } from '../../../core/dom.js';
import { setNoteActive, wireGeometryOf } from '../../wires/wires.js';

const ARROW_KEYS = 'ArrowUp ArrowDown ArrowLeft ArrowRight Delete';
const GRIPS = [
  { kind: 'start', label: 'Arrow start', help: 'Drag to the side of the note the arrow starts from, or use the arrow keys. Double-click or Delete resets the arrow.' },
  { kind: 'bend', label: 'Arrow bend', help: 'Drag to bend the arrow, or use the arrow keys (8 px; Shift: 40 px). Double-click or Delete resets the arrow.' },
  { kind: 'tip', label: 'Arrow tip', help: 'Drag along the part outline to move the tip, or use the arrow keys (4 px; Shift: 20 px). Double-click or Delete resets the arrow.' },
];

function gripSetHtml(note) {
  const key = esc(note.dataset.noteKey);
  const title = esc(note.getAttribute('aria-label') || note.dataset.noteKey);
  const buttons = GRIPS.map((grip) => `<button type="button" class="wire-grip is-${grip.kind}" data-grip="${grip.kind}"
    aria-label="${grip.label} of ${title}" aria-roledescription="arrow handle" aria-keyshortcuts="${ARROW_KEYS}" title="${grip.help}"></button>`);
  return `<div class="wire-grip-set" data-grip-key="${key}" role="group" aria-label="Arrow of ${title}">${buttons.join('')}</div>`;
}

const placeAt = (element, point) => { element.style.left = `${Math.round(point.x * 10) / 10}px`; element.style.top = `${Math.round(point.y * 10) / 10}px`; };

/**
 * Puts each handle at its place on the last wire drawing.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function placeWireGrips(stage) {
  const layer = $('.wire-grips', stage);
  if (!layer) return;
  const geometry = wireGeometryOf(stage);
  $$('[data-grip-key]', layer).forEach((set) => {
    const wire = geometry[set.dataset.gripKey];
    set.hidden = !wire;
    if (!wire) return;
    placeAt($('[data-grip="start"]', set), wire.start);
    placeAt($('[data-grip="bend"]', set), wire.middle);
    placeAt($('[data-grip="tip"]', set), wire.tip);
  });
}

const noteOf = (stage, key) => $$('.note', stage).find((note) => note.dataset.noteKey === key) || null;

/**
 * Shows the handles of one note (and hides the handles of the other notes).
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {string} key The note key.
 */
export function showGripsOf(stage, key) {
  $$('.wire-grips [data-grip-key]', stage).forEach((set) => set.classList.toggle('is-current', set.dataset.gripKey === key));
}

/**
 * Adds the handle layer to the stage (edit mode starts) or removes it (edit mode ends).
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {boolean} isOn True to add the handles.
 */
export function showWireGrips(stage, isOn) {
  const old = $('.wire-grips', stage);
  if (old) old.remove();
  if (!isOn) return;
  const layer = document.createElement('div');
  layer.className = 'wire-grips';
  layer.innerHTML = $$('.note', stage).map(gripSetHtml).join('');
  stage.insertBefore(layer, $('.stage-foot', stage));
  placeWireGrips(stage);
}

/**
 * The wire of a note stays blue while the pointer or the focus is on its handles. Mouse events,
 * not pointer events: they run after the part hover of the stage (bindWireHover), which turns off
 * every note that is not under the pointer.
 */
function bindGripFocus(stage) {
  const setOf = (target) => /** @type {HTMLElement | null} */ (target instanceof Element ? target.closest('.wire-grips [data-grip-key]') : null);
  const markWire = (set, isOn) => { if (set) setNoteActive(stage, noteOf(stage, set.dataset.gripKey), isOn); };
  const isBusy = (set) => set.contains(document.activeElement) || !!$('.is-dragging', set);
  stage.addEventListener('focusin', (event) => { const set = setOf(event.target); if (set) { showGripsOf(stage, set.dataset.gripKey); markWire(set, true); } });
  stage.addEventListener('focusout', (event) => { const set = setOf(event.target); if (set && !set.contains(/** @type {Node} */ (event.relatedTarget))) markWire(set, false); });
  stage.addEventListener('mouseover', (event) => markWire(setOf(event.target) || setOf(document.activeElement), true));
  stage.addEventListener('mouseout', (event) => { const set = setOf(event.target); if (set && !isBusy(set) && !set.contains(/** @type {Node} */ (event.relatedTarget))) markWire(set, false); });
}

/**
 * Keeps the handles in place after each drawing, and shows the handles of the note under the
 * pointer or with focus. Bound once per stage; it does nothing outside edit mode.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindWireGrips(stage) {
  stage.addEventListener('wires-drawn', () => placeWireGrips(stage));
  const showFor = (event) => {
    const note = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.note'));
    if (note && $('.wire-grips', stage)) showGripsOf(stage, note.dataset.noteKey);
  };
  stage.addEventListener('pointerover', showFor);
  stage.addEventListener('focusin', showFor);
  bindGripFocus(stage);
}
