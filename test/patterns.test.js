import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, updateWorld, fanShot, radialShot, circleSlam } from '../src/patterns.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createPlayer } from '../src/player.js';
import { BOSSES } from '../src/data.js';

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

test('TC-024 golem throw: warning line first, then a visible rock flies along it', () => {
  const p = createPlayer();
  const b = createBoss('golem');
  const w = createWorld(p, b);
  p.x = b.x; p.y = b.y + 150;                       // 골렘 바로 아래
  b.patternT = 0;
  const rnd = Math.random;
  Math.random = () => 0.9;                          // 패턴 목록 [강하, 쓰로잉] 중 쓰로잉
  try {
    updateBoss(b, w, 0.01);
  } finally { Math.random = rnd; }
  assert.equal(b.pattern, '쓰로잉');
  assert.equal(w.telegraphs[0].shape, 'line');

  const T = BOSSES.golem.throw;
  const tick = s => { for (let t = 0; t < s; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); } };
  p.x += 100;                                       // 예고 중에 옆으로 비킨다
  tick(T.delay - 0.05);
  assert.equal(w.shots.length, 0, 'no rock before the warning ends');
  tick(0.1);
  const rock = w.shots.find(s => s.sprite === 'rock');
  assert.ok(rock, 'rock is a real projectile');
  assert.ok(rock.vy > 0 && Math.abs(rock.vx) < 1e-9, 'flies the locked direction (down)');
  tick(1);
  assert.equal(p.hp, p.maxHp, 'stepping aside dodges it, the warning line itself does no damage');
});

test('rock hits the player who stays on the line', () => {
  const p = createPlayer();
  const b = createBoss('golem');
  const w = createWorld(p, b);
  p.x = b.x; p.y = b.y + 150;
  b.patternT = 0;
  const rnd = Math.random;
  Math.random = () => 0.9;
  try { updateBoss(b, w, 0.01); } finally { Math.random = rnd; }
  for (let t = 0; t < 2; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); p.x = b.x; p.y = b.y + 150; }
  assert.equal(p.hp, p.maxHp - BOSSES.golem.throw.dmg);
});