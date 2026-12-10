// @ts-check
/*
 * Saved note positions and arrows. The library's layout file (neo-docs.layout.json, data/layout.js
 * for the shell) keeps, per component, the offset of each moved note from its automatic position,
 * and the wire settings of each changed arrow:
 * { "<component id>": { "<note key>": { "dx": 8, "dy": -16, "wire": { "tip": { "edge": "top", "at": 0.4 } } } } }.
 * Only moved notes have an offset, so a note follows the component when the component size
 * changes, and a note that was not moved stays automatic. The overview, the playground and the
 * presentation show the same notes (anatomyOf), so they share one layout per component.
 * On a narrow, stacked stage the CSS does not apply the offsets (stage.css) and there are no wires.
 */
import { $$ } from '../../core/dom.js';

export const SAVED_LAYOUT = window.NEO_LAYOUT || {};
window.NEO_LAYOUT = SAVED_LAYOUT;

/** Functions that run after a stage is bound: (stage, entry). Dev tools add to this list. */
export const STAGE_ADDONS = [];

/** "Say what it does" -> "say-what-it-does". A second note with the same title gets "-2". */
function noteKeyOf(title, usedKeys) {
  const base = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'note';
  let key = base;
  for (let count = 2; usedKeys.has(key); count++) key = `${base}-${count}`;
  usedKeys.add(key);
  return key;
}

/**
 * The note keys of a stage, in note order.
 *
 * @param {AnatomySection[]} groups The note groups.
 * @returns {string[]} One key for each group.
 */
export function noteKeysOf(groups) {
  const used = new Set();
  return groups.map((group) => noteKeyOf(group.title, used));
}

/**
 * The saved wire settings of one note: the tip anchor on the part outline (tip), the offset of the
 * curve middle from its automatic place (bend), and the side of the note the wire starts from (start).
 * @typedef {{ tip?: { edge: string, at: number }, bend?: { dx: number, dy: number }, start?: string }} WireEdit
 */

/**
 * The saved layout of one note: its offset and its wire settings.
 * @typedef {{ dx: number, dy: number, wire?: WireEdit }} NoteLayout
 */

/**
 * The layouts of the notes of one component, by note key.
 * @typedef {Record<string, NoteLayout>} NoteOffsets
 */

/**
 * The saved offsets of a component: { <note key>: { dx, dy } }.
 *
 * @param {Entry} entry The component.
 * @returns {NoteOffsets} The saved offsets.
 */
export const savedOffsetsOf = (entry) => SAVED_LAYOUT[entry.id] || {};

const isOffset = (offset) => !!offset && (offset.dx !== 0 || offset.dy !== 0);

/**
 * Moves one note by `offset` (stage px) from its automatic position, and gives the note its wire
 * settings (drawWires reads them). No offset: automatic.
 *
 * @param {HTMLElement} note The note.
 * @param {NoteLayout | { dx: number, dy: number } | null} [offset] The offset in stage pixels.
 */
export function setNoteOffset(note, offset) {
  const wire = offset && /** @type {NoteLayout} */ (offset).wire;
  if (wire && Object.keys(wire).length) note.dataset.wireEdit = JSON.stringify(wire);
  else note.removeAttribute('data-wire-edit');
  if (!isOffset(offset)) {
    note.removeAttribute('data-moved');
    note.style.removeProperty('--note-dx');
    note.style.removeProperty('--note-dy');
    return;
  }
  note.dataset.moved = '';
  note.style.setProperty('--note-dx', `${offset.dx}px`);
  note.style.setProperty('--note-dy', `${offset.dy}px`);
}

/**
 * Puts every note of the stage at its saved offset (or automatic).
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {NoteOffsets} offsets The offsets of the notes, by note key.
 */
export function applyNoteOffsets(stage, offsets) {
  $$('.note', stage).forEach((note) => setNoteOffset(note, offsets[note.dataset.noteKey]));
}

/**
 * Applies the saved layout of the component on the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function applySavedOffsets(stage, entry) {
  applyNoteOffsets(stage, savedOffsetsOf(entry));
}

/**
 * Runs every function of STAGE_ADDONS for the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function runStageAddons(stage, entry) {
  STAGE_ADDONS.forEach((addon) => addon(stage, entry));
}
