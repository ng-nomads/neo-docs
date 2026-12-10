/**
 * The layout file of a library (config `site.layout`, default neo-docs.layout.json next to the
 * config): the offsets of the moved stage notes from their automatic positions, and the wire
 * settings of the changed arrows (all optional):
 *   { "<component id>": { "<note key>": { "dx": 8, "dy": -16,
 *     "wire": { "tip": { "edge": "top", "at": 0.4 }, "bend": { "dx": 0, "dy": -16 }, "start": "right" } } } }
 * tip: the edge of the part and the fraction along it (0 to 1, 3 decimals). bend: whole stage px
 * from the automatic curve middle. start: the side of the note the wire starts from.
 * Keys are sorted and each note is one line (fixed field order), so a change gives a clean diff.
 * The dev server writes it (tools/cli/dev/layout-endpoint.cjs); the build and the dev data step
 * read it (write-layout.cjs).
 */
const fs = require('fs');
const path = require('path');

const LIMITS = { fileBytes: 256 * 1024, notes: 64, offset: 4000, bend: 2000, components: 2000 };
const EDGES = ['top', 'right', 'bottom', 'left'];
const COMPONENT_ID = /^[A-Za-z0-9_.-]{1,120}$/;
const NOTE_KEY = /^[a-z0-9-]{1,80}$/;

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/** True when `value` is an object with only `allowed` keys and every `required` key. */
const hasKeys = (value, allowed, required = allowed) => isPlainObject(value)
  && Object.keys(value).every((key) => allowed.includes(key)) && required.every((key) => key in value);
const isWhole = (value, limit) => Number.isInteger(value) && Math.abs(value) <= limit;

/** An error text for a tip anchor, or ''. */
function tipError(tip) {
  if (!hasKeys(tip, ['edge', 'at'])) return 'wire.tip must be { "edge": side, "at": n }';
  if (!EDGES.includes(tip.edge)) return `wire.tip.edge must be one of ${EDGES.join(', ')}`;
  const isFraction = typeof tip.at === 'number' && tip.at >= 0 && tip.at <= 1 && Math.round(tip.at * 1000) / 1000 === tip.at;
  return isFraction ? '' : 'wire.tip.at must be a number from 0 to 1 with at most 3 decimals';
}

/** An error text for the wire settings of one note, or ''. */
function wireError(wire) {
  if (!hasKeys(wire, ['tip', 'bend', 'start'], []) || !Object.keys(wire).length) return 'wire must be an object with tip, bend or start';
  if ('tip' in wire && tipError(wire.tip)) return tipError(wire.tip);
  const isBend = hasKeys(wire.bend, ['dx', 'dy']) && isWhole(wire.bend.dx, LIMITS.bend) && isWhole(wire.bend.dy, LIMITS.bend);
  if ('bend' in wire && !isBend) return `wire.bend must be { "dx": n, "dy": n } with whole numbers from -${LIMITS.bend} to ${LIMITS.bend}`;
  if ('start' in wire && !EDGES.includes(wire.start)) return `wire.start must be one of ${EDGES.join(', ')}`;
  return '';
}

/** An error text for one note (offset and wire settings), or ''. Offsets are whole stage px within the limit. */
function offsetError(offset) {
  if (!hasKeys(offset, ['dx', 'dy', 'wire'], ['dx', 'dy'])) return 'must be { "dx": n, "dy": n } with an optional "wire"';
  if (!isWhole(offset.dx, LIMITS.offset) || !isWhole(offset.dy, LIMITS.offset)) return `dx and dy must be whole numbers from -${LIMITS.offset} to ${LIMITS.offset}`;
  return 'wire' in offset ? wireError(offset.wire) : '';
}

/** True when a note keeps nothing: no offset and no wire settings (such a note is not written). */
const isEmptyNote = (note) => note.dx === 0 && note.dy === 0 && !note.wire;

/** An error text for the notes of one component, or ''. */
function notesError(notes) {
  if (!isPlainObject(notes)) return 'must be an object of notes';
  const keys = Object.keys(notes);
  if (keys.length > LIMITS.notes) return `has more than ${LIMITS.notes} notes`;
  for (const key of keys) {
    if (!NOTE_KEY.test(key)) return `note key "${key.slice(0, 40)}" is not a-z, 0-9 and "-"`;
    const error = offsetError(notes[key]);
    if (error) return `note "${key}" ${error}`;
  }
  return '';
}

/** An error text for a whole layout, or ''. */
function layoutError(layout) {
  if (!isPlainObject(layout)) return 'the layout must be an object';
  const ids = Object.keys(layout);
  if (ids.length > LIMITS.components) return `the layout has more than ${LIMITS.components} components`;
  for (const id of ids) {
    if (!COMPONENT_ID.test(id)) return `component id "${id.slice(0, 40)}" is not valid`;
    const error = notesError(layout[id]);
    if (error) return `${id}: ${error}`;
  }
  return '';
}

/** One wire as stable text: the fields in a fixed order (tip, bend, start). */
function wireText(wire) {
  const fields = [];
  if (wire.tip) fields.push(`"tip": { "edge": ${JSON.stringify(wire.tip.edge)}, "at": ${wire.tip.at} }`);
  if (wire.bend) fields.push(`"bend": { "dx": ${wire.bend.dx}, "dy": ${wire.bend.dy} }`);
  if (wire.start) fields.push(`"start": ${JSON.stringify(wire.start)}`);
  return `{ ${fields.join(', ')} }`;
}

const noteText = (note) => `{ "dx": ${note.dx}, "dy": ${note.dy}${note.wire ? `, "wire": ${wireText(note.wire)}` : ''} }`;

/** The layout as stable text: sorted keys, two-space indent, one line per note, no empty components. */
function formatLayout(layout) {
  const ids = Object.keys(layout).filter((id) => Object.keys(layout[id]).length).sort();
  if (!ids.length) return '{}\n';
  const blocks = ids.map((id) => {
    const notes = layout[id];
    const lines = Object.keys(notes).sort().map((key) => `    ${JSON.stringify(key)}: ${noteText(notes[key])}`);
    return `  ${JSON.stringify(id)}: {\n${lines.join(',\n')}\n  }`;
  });
  return `{\n${blocks.join(',\n')}\n}\n`;
}

/** The layout in the file, or {} when there is no file. A wrong file stops with a clear line. */
function readLayout(file) {
  if (!file || !fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, 'utf8');
  if (Buffer.byteLength(text) > LIMITS.fileBytes) throw new Error(`${file}: the layout file is larger than ${LIMITS.fileBytes} bytes.`);
  let layout;
  try { layout = JSON.parse(text); } catch (error) { throw new Error(`${file}: not valid JSON (${error.message}).`); }
  const error = layoutError(layout);
  if (error) throw new Error(`${file}: ${error}.`);
  return layout;
}

/** Writes the layout atomically: a temporary file in the same folder, then a rename. */
function writeLayout(file, layout) {
  const text = formatLayout(layout);
  if (Buffer.byteLength(text) > LIMITS.fileBytes) throw new Error(`the layout would be larger than ${LIMITS.fileBytes} bytes`);
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(temporary, text);
  fs.renameSync(temporary, file);
  return text;
}

module.exports = { LIMITS, COMPONENT_ID, layoutError, notesError, isEmptyNote, formatLayout, readLayout, writeLayout };
