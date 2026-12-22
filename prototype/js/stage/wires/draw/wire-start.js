// @ts-check
/*
 * The start of a wire on a note: the saved wire settings, the automatic start side, and the start point.
 */
import { $ } from '../../../core/dom.js';

export const TAIL_GAP = 10;
export const SIDE_TANGENTS = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } };

/** @typedef {import('../../note-layout/saved-offsets.js').WireEdit} WireEdit */

/**
 * The saved wire settings of a note, or {} (a wrong value counts as none).
 *
 * @param {HTMLElement} note The note.
 * @returns {WireEdit} The settings.
 */
export function wireEditOf(note) {
  try {
    const edit = JSON.parse(note.dataset.wireEdit || '{}');
    return edit && typeof edit === 'object' ? edit : {};
  } catch {
    return {};
  }
}

/**
 * The side a wire starts from by default: beside the title (left and right notes), under the note (notes above).
 *
 * @param {HTMLElement} note The note.
 * @returns {string} 'left', 'right' or 'bottom'.
 */
export function autoSideOf(note) {
  const notes = note.closest('.notes').classList;
  if (notes.contains('top')) return 'bottom';
  return notes.contains('left') ? 'right' : 'left';
}

/** The start of a wire on one side: beside the note title (left, right) or above or under the note. */
export function wireStart(note, box, side) {
  const k = box.scale;
  const tangent = SIDE_TANGENTS[side];
  if (side === 'top' || side === 'bottom') {
    const whole = note.getBoundingClientRect();
    const y = side === 'bottom' ? (whole.bottom - box.top) / k + TAIL_GAP : (whole.top - box.top) / k - TAIL_GAP;
    return { point: { x: (whole.left + whole.width * 0.62 - box.left) / k, y }, tangent };
  }
  const title = $('.note-title span', note).getBoundingClientRect();
  const y = (title.top + title.height * 0.58 - box.top) / k;
  const x = side === 'right' ? (title.right - box.left) / k + TAIL_GAP : (title.left - box.left) / k - TAIL_GAP;
  return { point: { x, y }, tangent };
}

/** A page rect in stage px. */
export const toStage = (rect, box) => ({ x: (rect.left - box.left) / box.scale, y: (rect.top - box.top) / box.scale, width: rect.width / box.scale, height: rect.height / box.scale });
