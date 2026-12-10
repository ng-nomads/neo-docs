#!/usr/bin/env node
/* Proves the phase timer: off by default (no record, the value goes through), sums and counts, promises. */
const { test } = require('node:test');
const assert = require('assert');
const { createPhaseTimer } = require('./phase-timer.cjs');

function withProfile(value, run) {
  const before = process.env.NEO_DOCS_PROFILE;
  if (value === undefined) delete process.env.NEO_DOCS_PROFILE;
  else process.env.NEO_DOCS_PROFILE = value;
  try {
    return run();
  } finally {
    if (before === undefined) delete process.env.NEO_DOCS_PROFILE;
    else process.env.NEO_DOCS_PROFILE = before;
  }
}

test('off: the value goes through and no phase is kept', () => withProfile(undefined, () => {
  const timer = createPhaseTimer('test');
  assert.strictEqual(timer.measure('one', () => 42), 42);
  assert.deepStrictEqual(timer.report().phases, []);
}));

test('on: a phase sums its runs, counts them, and an error still counts', () => withProfile('1', () => {
  const timer = createPhaseTimer('test');
  timer.measure('one', () => 1);
  timer.measure('one', () => 2);
  assert.throws(() => timer.measure('two', () => { throw new Error('stop'); }), /stop/);
  const [one, two] = timer.report().phases;
  assert.deepStrictEqual([one.name, one.calls, two.name, two.calls], ['one', 2, 'two', 1]);
  timer.reset();
  assert.deepStrictEqual(timer.report().phases, []);
}));

test('on: a promise is timed until it settles', async () => {
  const timer = createPhaseTimer('test');
  const waiting = withProfile('1', () => timer.measure('wait', () => new Promise((resolve) => setTimeout(() => resolve('done'), 20))));
  assert.strictEqual(await waiting, 'done');
  assert.ok(timer.report().phases[0].ms >= 15);
});
