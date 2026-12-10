// Unit tests of the layout file: shape, ranges, size limit and stable text (node --test).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { LIMITS, formatLayout, isEmptyNote, layoutError, notesError, readLayout, writeLayout } = require('./layout-file.cjs');

const WIRE = { tip: { edge: 'top', at: 0.4 }, bend: { dx: 0, dy: -16 }, start: 'right' };

test('a note with an offset and wire settings is valid', () => {
  assert.equal(notesError({ 'say-what-it-does': { dx: 8, dy: -16, wire: WIRE } }), '');
  assert.equal(notesError({ 'say-what-it-does': { dx: 0, dy: 0, wire: { tip: { edge: 'left', at: 1 } } } }), '');
  assert.equal(notesError({ a: { dx: 0, dy: 8 } }), '');
});

test('wrong wire shapes are refused with a clear text', () => {
  const errorOf = (wire) => notesError({ a: { dx: 0, dy: 0, wire } });
  assert.match(errorOf({}), /wire must be an object/);
  assert.match(errorOf({ color: 'red' }), /wire must be an object/);
  assert.match(errorOf({ tip: { edge: 'middle', at: 0.5 } }), /wire.tip.edge/);
  assert.match(errorOf({ tip: { edge: 'top' } }), /wire.tip must be/);
  assert.match(errorOf({ tip: { edge: 'top', at: 1.5 } }), /from 0 to 1/);
  assert.match(errorOf({ tip: { edge: 'top', at: -0.1 } }), /from 0 to 1/);
  assert.match(errorOf({ tip: { edge: 'top', at: 0.12345 } }), /3 decimals/);
  assert.match(errorOf({ tip: { edge: 'top', at: '0.5' } }), /from 0 to 1/);
  assert.match(errorOf({ bend: { dx: 1.5, dy: 0 } }), /wire.bend/);
  assert.match(errorOf({ bend: { dx: LIMITS.bend + 1, dy: 0 } }), /wire.bend/);
  assert.match(errorOf({ bend: { dx: 0 } }), /wire.bend/);
  assert.match(errorOf({ start: 'middle' }), /wire.start/);
  assert.match(notesError({ a: { dx: 0, dy: 0, extra: 1 } }), /optional "wire"/);
  assert.match(notesError({ a: { wire: WIRE } }), /optional "wire"/);
});

test('the existing offset rules still hold', () => {
  assert.match(notesError({ a: { dx: 1.5, dy: 0 } }), /whole numbers/);
  assert.match(notesError({ a: { dx: LIMITS.offset + 8, dy: 0 } }), /whole numbers/);
  assert.match(notesError({ 'Not A Key': { dx: 0, dy: 0 } }), /note key/);
  assert.match(layoutError({ 'bad id!': {} }), /component id/);
});

test('a note with no offset and no wire is empty', () => {
  assert.ok(isEmptyNote({ dx: 0, dy: 0 }));
  assert.ok(!isEmptyNote({ dx: 0, dy: 0, wire: WIRE }));
  assert.ok(!isEmptyNote({ dx: 8, dy: 0 }));
});

test('the text is stable: sorted keys, one line per note, fixed wire field order', () => {
  const shuffled = { start: 'right', bend: { dy: -16, dx: 0 }, tip: { at: 0.4, edge: 'top' } };
  const text = formatLayout({ zed: {}, 'acme-button': { 'say-what-it-does': { dy: 0, dx: 8, wire: shuffled }, 'add-an-icon': { dx: 0, dy: 24 } } });
  assert.equal(text, [
    '{',
    '  "acme-button": {',
    '    "add-an-icon": { "dx": 0, "dy": 24 },',
    '    "say-what-it-does": { "dx": 8, "dy": 0, "wire": { "tip": { "edge": "top", "at": 0.4 }, "bend": { "dx": 0, "dy": -16 }, "start": "right" } }',
    '  }',
    '}',
    '',
  ].join('\n'));
  assert.deepEqual(JSON.parse(text)['acme-button']['say-what-it-does'].wire, WIRE);
  assert.equal(formatLayout(JSON.parse(text)), text);
});

test('the file round-trips, and a file over the size limit is refused', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'neo-layout-'));
  const file = path.join(folder, 'neo-docs.layout.json');
  try {
    const layout = { 'acme-button': { 'say-what-it-does': { dx: 8, dy: 0, wire: WIRE } } };
    writeLayout(file, layout);
    assert.deepEqual(readLayout(file), layout);
    fs.writeFileSync(file, `{"a": {}, "pad": "${'x'.repeat(LIMITS.fileBytes)}"}`);
    assert.throws(() => readLayout(file), /larger than/);
    fs.writeFileSync(file, JSON.stringify({ 'acme-button': { a: { dx: 0, dy: 0, wire: { tip: { edge: 'top', at: 2 } } } } }));
    assert.throws(() => readLayout(file), /from 0 to 1/);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
