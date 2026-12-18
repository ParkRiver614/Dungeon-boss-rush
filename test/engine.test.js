import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, circleHit, clamp } from '../src/engine.js';

test('norm(0,0) is zero, not NaN', () => {
  assert.deepEqual(norm(0, 0), { x: 0, y: 0 });
});

test('norm(3,4) has length 1', () => {
  const n = norm(3, 4);
  assert.ok(Math.abs(Math.hypot(n.x, n.y) - 1) < 1e-9);
});

test('circleHit is true when circles just touch', () => {
  assert.equal(circleHit({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 5 }), true);
  assert.equal(circleHit({ x: 0, y: 0, r: 5 }, { x: 10.1, y: 0, r: 5 }), false);
});

test('clamp keeps value in range', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
});
