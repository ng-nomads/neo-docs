// Unit tests of the arrow tip anchors and the bent route (node --test).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anchorOfLanding, anchorOfPoint, isTipAnchor, landingAtAnchor, stepAnchor } from './wire-anchor.js';
import { buildWire, middleOfCurve } from './wire-curve.js';
import { routeOf } from './wire-route.js';

const PART = { x: 100, y: 50, width: 80, height: 40 };
const COMPONENT = { x: 90, y: 40, width: 120, height: 60 };

test('a point above the part snaps to the top edge, with the fraction along it', () => {
  assert.deepEqual(anchorOfPoint({ x: 120, y: 10 }, PART), { edge: 'top', at: 0.25 });
  assert.deepEqual(anchorOfPoint({ x: 60, y: 10 }, PART), { edge: 'top', at: 0 });
});

test('a point snaps to the nearest edge, also from inside the part', () => {
  assert.deepEqual(anchorOfPoint({ x: 260, y: 60 }, PART), { edge: 'right', at: 0.25 });
  assert.deepEqual(anchorOfPoint({ x: 140, y: 88 }, PART), { edge: 'bottom', at: 0.5 });
  assert.deepEqual(anchorOfPoint({ x: 103, y: 70 }, PART), { edge: 'left', at: 0.5 });
});

test('fractions keep 3 decimals and stay from 0 to 1', () => {
  const anchor = anchorOfPoint({ x: 100 + 80 / 3, y: 0 }, PART);
  assert.equal(anchor.at, 0.333);
  assert.ok(isTipAnchor(anchor));
  assert.ok(!isTipAnchor({ edge: 'top', at: 1.2 }) && !isTipAnchor({ edge: 'middle', at: 0.2 }) && !isTipAnchor(null));
});

test('the tip of an anchor is on the edge line and outside the component box', () => {
  const top = landingAtAnchor({ edge: 'top', at: 0.5 }, PART, COMPONENT);
  assert.equal(top.tip.x, 140);
  assert.ok(top.tip.y < COMPONENT.y, `tip y ${top.tip.y} is above the component`);
  assert.deepEqual(top.normal, { x: 0, y: -1 });
  const left = landingAtAnchor({ edge: 'left', at: 0.25 }, PART, COMPONENT);
  assert.equal(left.tip.y, 60);
  assert.ok(left.tip.x < COMPONENT.x);
});

test('an anchor keeps its place on the part when the part changes size', () => {
  const anchor = { edge: 'bottom', at: 0.4 };
  const wide = { x: 100, y: 50, width: 160, height: 40 };
  const landing = landingAtAnchor(anchor, wide, { x: 90, y: 40, width: 200, height: 60 });
  assert.equal(landing.tip.x, 100 + 160 * 0.4);
  assert.deepEqual(anchorOfLanding(landing, wide), anchor);
});

test('anchorOfLanding gives back the anchor of a landing', () => {
  for (const anchor of [{ edge: 'top', at: 0.1 }, { edge: 'right', at: 0.75 }, { edge: 'bottom', at: 1 }, { edge: 'left', at: 0 }]) {
    assert.deepEqual(anchorOfLanding(landingAtAnchor(anchor, PART, COMPONENT), PART), anchor);
  }
});

test('arrow keys move the tip along the edge, and across to the edge on that side', () => {
  assert.deepEqual(stepAnchor({ edge: 'top', at: 0.5 }, 'right', 8, PART), { edge: 'top', at: 0.6 });
  assert.deepEqual(stepAnchor({ edge: 'left', at: 0.5 }, 'up', 8, PART), { edge: 'left', at: 0.3 });
  assert.deepEqual(stepAnchor({ edge: 'top', at: 0.5 }, 'down', 8, PART), { edge: 'bottom', at: 0.5 });
  assert.deepEqual(stepAnchor({ edge: 'top', at: 0.95 }, 'right', 20, PART), { edge: 'top', at: 1 });
});

test('at an end of an edge, a key along it turns the corner', () => {
  assert.deepEqual(stepAnchor({ edge: 'top', at: 1 }, 'right', 4, PART), { edge: 'right', at: 0 });
  assert.deepEqual(stepAnchor({ edge: 'top', at: 0 }, 'left', 4, PART), { edge: 'left', at: 0 });
  assert.deepEqual(stepAnchor({ edge: 'bottom', at: 0 }, 'left', 4, PART), { edge: 'left', at: 1 });
  assert.deepEqual(stepAnchor({ edge: 'right', at: 1 }, 'down', 4, PART), { edge: 'bottom', at: 1 });
});

test('a bend moves the curve middle and the curve goes through it', () => {
  const landing = landingAtAnchor({ edge: 'left', at: 0.5 }, PART, COMPONENT);
  const start = { x: -100, y: 70 };
  const auto = buildWire(start, { x: 1, y: 0 }, landing, 0);
  const bent = buildWire(start, { x: 1, y: 0 }, landing, 0, { dx: 0, dy: -40 });
  assert.ok(Math.abs(bent.middle.y - (auto.autoMiddle.y - 40)) < 0.01, 'the bend handle is at the middle plus the bend');
  assert.deepEqual(bent.autoMiddle, auto.autoMiddle);
  assert.match(bent.line, /^M [-\d. ]+( C [-\d. ]+)+$/, 'only cubic curves, no straight polyline');
  assert.notEqual(bent.line, auto.line);
});

test('a bend point inside the component margin moves out of it', () => {
  const landing = landingAtAnchor({ edge: 'top', at: 0.5 }, PART, COMPONENT);
  const route = routeOf({ x: 140, y: -100 }, landing, { x: 140, y: 70 });
  assert.ok(route.via.y <= COMPONENT.y - 14 || route.via.y >= COMPONENT.y + COMPONENT.height + 14 || route.via.x <= COMPONENT.x - 14 || route.via.x >= COMPONENT.x + COMPONENT.width + 14);
});

test('the middle of a straight curve is half way', () => {
  const middle = middleOfCurve([[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 90, y: 0 }, { x: 100, y: 0 }]]);
  assert.ok(Math.abs(middle.x - 50) < 0.5 && middle.y === 0);
});
