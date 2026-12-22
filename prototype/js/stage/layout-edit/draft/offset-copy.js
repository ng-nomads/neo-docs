// @ts-check
/*
 * Copy and compare note offsets of the layout draft.
 */

/** @typedef {import('../../note-layout/saved-offsets.js').NoteOffsets} NoteOffsets */

/**
 * Makes a deep copy of the offsets.
 *
 * @param {NoteOffsets} offsets The offsets of the notes.
 * @returns {NoteOffsets} The copy.
 */
export const copyOffsets = (offsets) => JSON.parse(JSON.stringify(offsets));
/**
 * Tells if two sets of offsets are equal.
 *
 * @param {NoteOffsets} a The first offsets.
 * @param {NoteOffsets} b The second offsets.
 * @returns {boolean} True when they are equal.
 */
export const sameOffsets = (a, b) => stableText(a) === stableText(b);

/** JSON with the keys of every object sorted, so the key order does not count. */
function stableText(value) {
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableText(value[key])}`).join(',')}}`;
}
