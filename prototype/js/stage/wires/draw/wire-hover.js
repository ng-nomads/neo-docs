// @ts-check
/*
 * Hover and focus on notes and parts: the wire turns blue and the part gets an outline.
 */
import { $, $$ } from '../../../core/dom.js';
import { hoverPart, markPart } from '../../part-box.js';

/**
 * Turns one note, its wire and its part active (blue) or back to grey.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {HTMLElement | null} note The note.
 * @param {boolean} isOn True to make the note active.
 */
export function setNoteActive(stage, note, isOn) {
  if (!note || (!isOn && note.classList.contains('is-step'))) return;
  note.classList.toggle('is-active', isOn);
  const i = $$('.note', stage).indexOf(note);
  const g = $(`[data-wire="${i}"]`, stage);
  if (g) { g.classList.toggle('is-active', isOn); if (isOn) g.parentNode.append(g); }
  markPart(stage, note.dataset.target, isOn);
}

/**
 * Hover or focus on a note (or on its part) makes the wire blue and outlines the part.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindWireHover(stage) {
  const setActive = (note, isOn) => setNoteActive(stage, note, isOn);
  $$('.note', stage).forEach((note) => {
    note.addEventListener('mouseenter', () => setActive(note, true));
    note.addEventListener('mouseleave', () => !note.contains(document.activeElement) && setActive(note, false));
    note.addEventListener('focusin', () => setActive(note, true));
    note.addEventListener('focusout', (e) => !note.contains(e.relatedTarget) && setActive(note, false));
  });
  stage.addEventListener('mouseover', (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest('[data-live-frame]')) return;
    const part = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-mock] [data-part]'));
    hoverPart(stage, part ? part.dataset.part : null);
  });
  stage.addEventListener('mouseleave', () => $$('.note', stage).forEach((n) => !n.contains(document.activeElement) && setActive(n, false)));
}
