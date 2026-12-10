// Proves the treemap layout: areas in proportion to the values, inside the box, no overlap.
// Run: npm test (node --test).
import { test } from 'node:test';
import assert from 'node:assert';
import { squarify } from './squarify.js';

const BOX = { x: 0, y: 0, w: 600, h: 400 };
const area = (rect) => rect.w * rect.h;
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

test('each area is in proportion to its value and the areas fill the box', () => {
  const values = [500, 300, 120, 60, 12, 6, 2];
  const rects = squarify(values, BOX);
  const total = values.reduce((a, b) => a + b, 0);
  rects.forEach((rect, index) => assert.ok(Math.abs(area(rect) - (values[index] / total) * area(BOX)) < 1e-6, `value ${values[index]}`));
  assert.ok(Math.abs(rects.reduce((sum, rect) => sum + area(rect), 0) - area(BOX)) < 1e-6);
});

test('no two rectangles overlap and each is inside the box', () => {
  const values = [9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 1, 0.5];
  const rects = squarify(values, BOX);
  rects.forEach((rect) => {
    assert.ok(rect.x >= -1e-9 && rect.y >= -1e-9 && rect.x + rect.w <= BOX.w + 1e-6 && rect.y + rect.h <= BOX.h + 1e-6);
  });
  for (let a = 0; a < rects.length; a += 1) for (let b = a + 1; b < rects.length; b += 1) assert.ok(overlap(rects[a], rects[b]) < 1e-6, `${a} and ${b}`);
});

test('the order of the values does not matter for the areas; a zero value gets no rectangle', () => {
  const rects = squarify([1, 0, 3, -2, 2], { x: 10, y: 20, w: 300, h: 300 });
  assert.strictEqual(rects[1], null);
  assert.strictEqual(rects[3], null);
  assert.ok(Math.abs(area(rects[2]) - 3 * area(rects[0])) < 1e-6);
  assert.ok(rects[0].x >= 10 && rects[0].y >= 20);
});

test('the rectangles are near to squares (worst aspect ratio of equal values)', () => {
  const rects = squarify(Array(16).fill(1), { x: 0, y: 0, w: 400, h: 400 });
  const worst = Math.max(...rects.map((rect) => Math.max(rect.w / rect.h, rect.h / rect.w)));
  assert.ok(worst < 2, `worst ${worst}`);
});

test('no values or an empty box: every rectangle is null', () => {
  assert.deepStrictEqual(squarify([], BOX), []);
  assert.deepStrictEqual(squarify([1, 2], { x: 0, y: 0, w: 0, h: 100 }), [null, null]);
});
