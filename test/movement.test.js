// 보스 이동: 구석에 몰리거나 플레이어가 붙어 있어도 제자리에 굳지 않아야 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_ORDER, BOSSES, ARENA } from '../src/data.js';
import { createPlayer } from '../src/player.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createWorld, updateWorld } from '../src/patterns.js';

const dt = 1 / 60;
const edge = r => ARENA.wall + r;

function setup(id) {
  const p = createPlayer(), b = createBoss(id), w = createWorld(p, b);
  return { p, b, w };
}

for (const id of ['wind', 'fire']) test(`TC-090 ${id} walks out of a corner instead of freezing there (20 tries)`, () => {
  for (let i = 0; i < 20; i++) {
    const { p, b, w } = setup(id);
    const c = { x: edge(b.r), y: edge(b.r) };
    b.x = c.x; b.y = c.y;
    p.x = c.x + 42; p.y = c.y + 42;                 // 구석 앞을 막고 선 플레이어
    b.cd = 99; b.patternT = 99;                     // 공격 없이 움직임만 본다
    let far = 0;
    for (let t = 0; t < 4; t += dt) { updateBoss(b, w, dt); far = Math.max(far, Math.hypot(b.x - c.x, b.y - c.y)); }
    assert.ok(far > 80, `only got ${far.toFixed(0)}px away from the corner`);
  }
});

test('TC-091 bosses keep moving while a player sticks to them', () => {
  const MAX_STILL = { golem: 0.8, wind: 0.7, fire: 0.7 };   // 예고 동안은 멈추므로 0 은 아니다
  for (const id of BOSS_ORDER) {
    const { p, b, w } = setup(id);
    let still = 0, n = 0;
    for (let t = 0; t < 120; t += dt, n++) {
      const d = Math.hypot(b.x - p.x, b.y - p.y), reach = 42;     // 플레이어가 칼이 닿는 거리까지 계속 따라붙는다
      if (d > reach) { const s = Math.min(d - reach, p.speed * dt); p.x += (b.x - p.x) / d * s; p.y += (b.y - p.y) / d * s; }
      const x = b.x, y = b.y;
      updateBoss(b, w, dt); updateWorld(w, dt);
      p.hp = p.maxHp;
      if (Math.hypot(b.x - x, b.y - y) < 0.05) still++;
    }
    assert.ok(still / n < MAX_STILL[id], `${id} stands still ${(100 * still / n).toFixed(0)}% of the time`);
  }
});

test('TC-092 a walking boss never leaves the arena', () => {
  for (const id of BOSS_ORDER) {
    const { p, b, w } = setup(id), m = edge(BOSSES[id].r) - 1e-9;
    for (let t = 0; t < 60; t += dt) {
      updateBoss(b, w, dt); updateWorld(w, dt); p.hp = p.maxHp;
      assert.ok(b.x >= m && b.x <= ARENA.w - m && b.y >= m && b.y <= ARENA.h - m, `${id} at ${b.x},${b.y}`);
    }
  }
});
