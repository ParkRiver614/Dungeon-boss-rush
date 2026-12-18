import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, updateWorld, fanShot, radialShot, circleSlam } from '../src/patterns.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createPlayer } from '../src/player.js';

const deg = s => Math.atan2(s.vy, s.vx) * 180 / Math.PI;

test('fanShot makes count shots, symmetric around dir', () => {
  const w = createWorld(createPlayer(), null);
  fanShot(w, { x: 100, y: 100 }, { x: 1, y: 0 }, 5, 60, 200, 1);
  assert.equal(w.shots.length, 5);
  const angles = w.shots.map(deg).sort((a, b) => a - b);
  assert.ok(Math.abs(angles[0] + 30) < 1e-9 && Math.abs(angles[4] - 30) < 1e-9);
  assert.ok(Math.abs(angles.reduce((a, b) => a + b, 0)) < 1e-9);
});

test('radialShot(8) makes 8 shots 45 degrees apart', () => {
  const w = createWorld(createPlayer(), null);
  radialShot(w, 100, 100, 8, 200, 1);
  assert.equal(w.shots.length, 8);
  const angles = w.shots.map(s => (deg(s) + 360) % 360).sort((a, b) => a - b);
  angles.forEach((a, i) => assert.ok(Math.abs(a - i * 45) < 1e-9));
});

test('telegraph deals damage only after its delay', () => {
  const p = createPlayer();
  const w = createWorld(p, null);
  circleSlam(w, p.x, p.y, 30, 1, 2);
  updateWorld(w, 0.9);
  assert.equal(p.hp, 10);
  updateWorld(w, 0.2);
  assert.equal(p.hp, 8);
  assert.equal(w.telegraphs.length, 0);
});

test('golem rests at least 2s between patterns (100 patterns)', () => {
  const p = createPlayer();
  const b = createBoss('golem');
  const w = createWorld(p, b);
  const dt = 0.05;
  let t = 0, prev = null, lastEnd = null, starts = 0, minGap = Infinity;
  while (starts < 100) {
    updateBoss(b, w, dt);
    updateWorld(w, dt);
    p.hp = p.maxHp;
    t += dt;
    if (b.pattern && !prev) {
      if (lastEnd !== null) minGap = Math.min(minGap, t - lastEnd);
      starts++;
    }
    if (!b.pattern && prev) lastEnd = t;
    prev = b.pattern;
  }
  assert.ok(minGap >= 2 - 1e-6, `min gap ${minGap}`);
});
