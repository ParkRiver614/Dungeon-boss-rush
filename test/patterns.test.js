import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, updateWorld, fanShot, radialShot, circleSlam, meleeFan, homingHazard, fireField } from '../src/patterns.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createPlayer, updatePlayer } from '../src/player.js';
import { BOSSES, PLAYER, ARENA } from '../src/data.js';
import { SPRITES } from '../src/sprites.js';

const still = { keys: new Set(), mouse: { x: 0, y: 0 }, pressed: () => false, consumeClick: () => false };

test('homing hazard (tornado) follows the player but is slower', () => {
  const T = BOSSES.wind.tornado;
  assert.ok(T.speed < PLAYER.speed);
  const p = createPlayer();
  const w = createWorld(p, null);
  p.x = 400; p.y = 200;
  homingHazard(w, 100, 200, T.speed, T.life, T.dmg, T.tickCd);
  updateWorld(w, 1);
  assert.ok(Math.abs(w.hazards[0].x - (100 + T.speed)) < 1e-9);
  assert.equal(w.hazards[0].y, 200);
});

test('homing hazard hurts at most once per tickCd, then disappears after life', () => {
  const T = BOSSES.wind.tornado;
  const p = createPlayer();
  const w = createWorld(p, null);
  homingHazard(w, p.x, p.y, 0, T.life, 1, T.tickCd);
  const run = s => { for (let t = 0; t < s - 1e-9; t += 0.05) { p.invT = 0; updateWorld(w, 0.05); } };
  run(0.95);
  assert.equal(p.hp, p.maxHp - 1);
  run(0.1);
  assert.equal(p.hp, p.maxHp - 2);
  run(T.life);
  assert.equal(w.hazards.length, 0);
});

test('TC-043 a fan with push hurts and knocks the player away from its center, never out of the arena', () => {
  const p = createPlayer();
  const w = createWorld(p, null);
  const x0 = p.x;
  meleeFan(w, { x: p.x - 50, y: p.y }, { x: 1, y: 0 }, 100, 70, 0.01, 1, 40);
  updateWorld(w, 0.02);
  assert.equal(p.hp, p.maxHp - 1);
  for (let t = 0; t < PLAYER.knockTime + 0.1; t += 0.01) updatePlayer(p, still, 0.01);
  assert.ok(Math.abs(p.x - (x0 + 40)) < 0.5, `moved ${p.x - x0}`);

  const q = createPlayer();
  const w2 = createWorld(q, null);
  q.x = ARENA.w - ARENA.wall - q.r - 5;              // 벽 바로 앞
  meleeFan(w2, { x: q.x - 50, y: q.y }, { x: 1, y: 0 }, 100, 70, 0.01, 1, 40);
  updateWorld(w2, 0.02);
  for (let t = 0; t < PLAYER.knockTime + 0.1; t += 0.01) updatePlayer(q, still, 0.01);
  assert.equal(q.x, ARENA.w - ARENA.wall - q.r);
});

test('TC-042 wind gust fires no shots: in the fan you take damage and get pushed back, outside you are safe', () => {
  const G = BOSSES.wind.gust;
  for (const [dist, inside] of [[G.range - 20, true], [G.range + 30, false]]) {
    const p = createPlayer();
    const b = createBoss('wind');
    const w = createWorld(p, b);
    b.patternT = 0; b.cd = 99; b.nextTornado = 999;  // 평소 파편 멈춤, 큰 패턴은 돌풍만
    p.x = b.x + dist; p.y = b.y;                     // 옆쪽 (위아래는 벽이 가까워 밀려나다 막힌다)
    const rnd = Math.random;
    Math.random = () => 0.1;
    try { updateBoss(b, w, 0.01); } finally { Math.random = rnd; }
    assert.equal(b.pattern, '돌풍');
    for (let t = 0; t < G.delay + 0.05; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); p.x = b.x + dist; p.y = b.y; }
    assert.equal(w.shots.length, 0);
    assert.equal(p.hp, inside ? p.maxHp - G.dmg : p.maxHp);
    const x0 = p.x;
    for (let t = 0; t < PLAYER.knockTime + 0.05; t += 0.01) updatePlayer(p, still, 0.01);
    if (inside) assert.ok(p.x - x0 > G.push * 0.9, `pushed ${p.x - x0}`);   // 보스 반대쪽(오른쪽)으로
    else assert.equal(p.x, x0);
  }
});

test('wind shards are spinning pixel-art wind blades, as wide as their hitbox', () => {
  const N = BOSSES.wind.shard;
  const p = createPlayer();
  const b = createBoss('wind');
  const w = createWorld(p, b);
  b.patternT = 99; b.cd = 0;
  for (let t = 0; t < N.delay + 0.05 && !w.shots.length; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); p.invT = 9; }
  assert.equal(w.shots.length, 1);
  assert.equal(w.shots[0].sprite, 'gale');
  assert.equal(SPRITES.gale.rows[0].length, w.shots[0].r * 2, 'drawn 1:1, so one sprite pixel = one game pixel');
});

test('wind spirit backs away when the player comes close', () => {
  const p = createPlayer();
  const b = createBoss('wind');
  const w = createWorld(p, b);
  b.cd = 99; b.patternT = 99;                        // 공격 없이 움직임만 본다
  p.x = b.x; p.y = b.y + BOSSES.wind.near - 30;
  const d0 = Math.hypot(p.x - b.x, p.y - b.y);
  for (let t = 0; t < 0.5; t += 0.05) updateBoss(b, w, 0.05);
  assert.ok(Math.hypot(p.x - b.x, p.y - b.y) > d0 + 10);
});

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

for (const id of ['golem', 'wind', 'fire']) test(`${id} rests at least its gap between big patterns (100 patterns)`, () => {
  const p = createPlayer();
  const b = createBoss(id);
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
  assert.ok(minGap >= BOSSES[id].gap - 1e-6, `min gap ${minGap} < ${BOSSES[id].gap}`);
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
test('tornado is not summoned again within its cooldown', () => {
  const T = BOSSES.wind.tornado;
  const p = createPlayer();
  const b = createBoss('wind');
  const w = createWorld(p, b);
  const rnd = Math.random;
  Math.random = () => 0.9;                          // 큰 패턴을 항상 회오리로 뽑는다
  const spawns = [];
  try {
    for (let t = 0; t < 40; t += 0.05) {
      const before = w.hazards.length;
      updateBoss(b, w, 0.05);
      updateWorld(w, 0.05);
      p.hp = p.maxHp;
      if (w.hazards.length > before) spawns.push(t);
    }
  } finally { Math.random = rnd; }
  assert.ok(spawns.length >= 3, `spawns ${spawns}`);
  for (let i = 1; i < spawns.length; i++) assert.ok(spawns[i] - spawns[i - 1] >= T.cd - 1e-6, `gap ${spawns[i] - spawns[i - 1]}`);
  assert.ok(T.life < T.cd, 'a quiet time with no tornado between two tornados');
});
test('tornado warning circle is exactly where and as big as the tornado', () => {
  const T = BOSSES.wind.tornado;
  const p = createPlayer();
  const b = createBoss('wind');
  const w = createWorld(p, b);
  b.patternT = 0; b.cd = 99;
  const rnd = Math.random;
  Math.random = () => 0.9;
  try { updateBoss(b, w, 0.01); } finally { Math.random = rnd; }
  const warn = w.telegraphs.find(t => t.shape === 'circle');
  for (let t = 0; t < T.delay + 0.5 && !w.hazards.length; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); }
  const h = w.hazards[0];                           // 생긴 바로 그 프레임 (한 프레임 이동분만 차이)
  assert.equal(warn.r, h.r);
  assert.ok(Math.hypot(warn.x - h.x, warn.y - h.y) <= T.speed * 0.01 + 1e-9);
});
test('TC-022 golem slam shards are small pixel-art rock pieces, same size as their hitbox', () => {
  const S = BOSSES.golem.slam;
  const p = createPlayer();
  const b = createBoss('golem');
  const w = createWorld(p, b);
  b.patternT = 0;
  const rnd = Math.random;
  Math.random = () => 0.1;                          // [강하, 쓰로잉] 중 강하
  try { updateBoss(b, w, 0.01); } finally { Math.random = rnd; }
  assert.equal(b.pattern, '강하');
  for (let t = 0; t < S.delay + 0.2 && !w.shots.length; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); p.invT = 9; }
  assert.equal(w.shots.length, S.shards);
  for (const s of w.shots) {
    assert.equal(s.sprite, 'shard');
    assert.equal(s.r, S.shardR);
    assert.equal(SPRITES.shard.rows[0].length * 2, s.r * 2, 'sprite drawn at 2x is as wide as the hitbox');
  }
});
test('golem shards are bright enough to see on the dark floor', () => {
  const { rows, pal } = SPRITES.shard;
  const count = {};
  for (const row of rows) for (const ch of row) if (ch !== '.') count[ch] = (count[ch] || 0) + 1;
  const main = Object.keys(count).sort((a, b) => count[b] - count[a])[0];   // 가장 많이 쓴 색
  const [r, g, b] = [1, 3, 5].map(i => parseInt(pal[main].slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  assert.ok(lum >= 0.45, `main color ${pal[main]} luminance ${lum.toFixed(2)}`);
  assert.ok(rows[0].length >= 6, 'at least 6px wide (12px on screen)');
});
// ---------------- 불 악마 ----------------
const forceFire = (b, w, rnd) => {
  b.patternT = 0;                                   // 쉬는 시간 끝
  const r = Math.random;
  let used = false;                                 // 첫 호출(패턴 고르기)만 고정, 원 자리 등은 진짜 무작위
  Math.random = () => (used ? r() : (used = true, rnd));  // 패턴 목록 [불뿜기, 불바다]
  try { updateBoss(b, w, 0.01); } finally { Math.random = r; }
};
const runFor = (b, w, p, s, keepInv = true) => {
  for (let t = 0; t < s; t += 0.01) { updateBoss(b, w, 0.01); updateWorld(w, 0.01); if (keepInv) p.invT = 9; }
};

test('fire field hurts every 0.5s while standing in it and is gone after 8s', () => {
  const F = BOSSES.fire.sea;
  const p = createPlayer();
  const w = createWorld(p, null);
  fireField(w, p.x, p.y, F.r, F.fieldLife, F.fieldDmg, F.fieldTick);
  for (let t = 0; t < 1.0 - 1e-9; t += 0.05) { p.invT = 0; updateWorld(w, 0.05); }
  assert.equal(p.hp, p.maxHp - 2, 'two ticks in the first second');
  for (let t = 0; t < F.fieldLife; t += 0.05) updateWorld(w, 0.05);
  assert.equal(w.hazards.length, 0);
});

test('TC-078 a fire field burns only when the feet are inside the drawn circle', () => {
  const R = BOSSES.fire.sea.r;
  for (let deg = 0; deg < 360; deg += 30) for (const [dist, burns] of [[R - 1, true], [R + 1, false]]) {
    const p = createPlayer(), w = createWorld(p, null);
    fireField(w, 300, 180, R, 8, 1, 0.5);
    p.x = 300 + Math.cos(deg * Math.PI / 180) * dist;
    p.y = 180 + Math.sin(deg * Math.PI / 180) * dist - p.r;      // 발은 중심보다 p.r 만큼 아래에 있다
    updateWorld(w, 0.01);
    assert.equal(p.hp < p.maxHp, burns, `${deg}deg, feet ${dist}px from the center (radius ${R})`);
  }
});

test('fire demon normal attack alternates: lob, burst, lob', () => {
  const B = BOSSES.fire;
  const p = createPlayer();
  const b = createBoss('fire');
  const w = createWorld(p, b);
  b.patternT = 999;
  const seen = [];
  for (let t = 0; t < B.normalEvery * 3 - 0.1; t += 0.01) {
    const before = b.act;
    updateBoss(b, w, 0.01); updateWorld(w, 0.01); p.invT = 9;
    if (b.act && b.act !== before) seen.push(b.normalName);
  }
  assert.deepEqual(seen, ['lob', 'burst', 'lob']);
});

test('lob: min~max red circles (one on the player), then explode for 1', () => {
  const L = BOSSES.fire.lob;
  for (let i = 0; i < 20; i++) {
    const p = createPlayer();
    const b = createBoss('fire');
    const w = createWorld(p, b);
    b.patternT = 999;
    updateBoss(b, w, 0.01);
    const c = w.telegraphs.filter(t => t.shape === 'circle');
    assert.ok(c.length >= L.min && c.length <= L.max, `${c.length} circles`);
    assert.ok(c.every(t => t.dmg === L.dmg && t.r === L.r));
    assert.ok(c.some(t => t.x === p.x && t.y === p.y), 'one lands on the player');
    for (const a of c) for (const z of c) if (a !== z) assert.ok(Math.hypot(a.x - z.x, a.y - z.y) >= L.r * 2 - 1e-9, 'no overlap');
    assert.equal(w.shots.length, 0, 'no fan of fireballs any more');
    runFor(b, w, p, L.delay + 0.05, false);
    assert.equal(p.hp, p.maxHp - L.dmg);
    assert.ok(w.fx.some(f => f.kind === 'boom'));
  }
});

test('burst: red line, then count fireballs one after another along the same line', () => {
  const U = BOSSES.fire.burst;
  const p = createPlayer();
  const b = createBoss('fire');
  const w = createWorld(p, b);
  b.patternT = 999;
  b.nextNormal = 'burst';
  p.x = b.x; p.y = b.y + 200;
  updateBoss(b, w, 0.01);
  const line = w.telegraphs.find(t => t.shape === 'line' && t.dmg === 0);
  assert.ok(line);
  runFor(b, w, p, U.delay + 0.02);
  for (let i = 1; i <= U.count; i++) {
    assert.equal(w.shots.length, i);
    if (i < U.count) runFor(b, w, p, U.interval);
  }
  // 경고선 방향 그대로 날아간다 (나란하면 외적이 0)
  assert.ok(w.shots.every(s => s.sprite === 'fireball' && Math.abs(s.vx * line.dir.y - s.vy * line.dir.x) < 1e-6 && s.vy > 0), 'same locked direction');
});

test('fire breath: red line, then 2 damage on the line, none if you step aside', () => {
  const B = BOSSES.fire.breath;
  const p = createPlayer();
  const b = createBoss('fire');
  const w = createWorld(p, b);
  b.cd = 99;
  p.x = b.x; p.y = b.y + 150;
  forceFire(b, w, 0.1);
  assert.equal(b.pattern, '불뿜기');
  assert.ok(w.telegraphs.some(t => t.shape === 'line' && t.dmg === B.dmg));
  runFor(b, w, p, B.delay + 0.1, false);
  assert.equal(p.hp, p.maxHp - B.dmg);

  const q = createPlayer();
  const b2 = createBoss('fire');
  const w2 = createWorld(q, b2);
  b2.cd = 99;
  q.x = b2.x; q.y = b2.y + 150;
  forceFire(b2, w2, 0.1);
  q.x += 60;                                        // 옆으로 비킨다
  runFor(b2, w2, q, B.delay + 0.1, false);
  assert.equal(q.hp, q.maxHp);
});

test('sea of fire: min~max red circles, then a fire field on each spot', () => {
  const S = BOSSES.fire.sea;
  const p = createPlayer();
  const b = createBoss('fire');
  const w = createWorld(p, b);
  b.cd = 99;
  forceFire(b, w, 0.9);
  assert.equal(b.pattern, '불바다');
  const circles = w.telegraphs.filter(t => t.shape === 'circle').map(t => ({ x: t.x, y: t.y }));
  assert.ok(circles.length >= S.min && circles.length <= S.max, `${circles.length} circles`);
  assert.ok(circles.some(c => c.x === p.x && c.y === p.y), 'one circle on the player');
  runFor(b, w, p, S.delay + 0.05);
  const fields = w.hazards.filter(h => h.kind === 'fire');
  assert.equal(fields.length, circles.length);
  for (const c of circles) assert.ok(fields.some(f => f.x === c.x && f.y === c.y));
});
test('sea of fire makes enough circles even when the player is in a corner (200 tries)', () => {
  const S = BOSSES.fire.sea;
  for (let i = 0; i < 200; i++) {
    const p = createPlayer(), b = createBoss('fire'), w = createWorld(p, b);
    p.x = ARENA.wall + p.r; p.y = ARENA.wall + p.r;
    b.cd = 99;
    forceFire(b, w, 0.9);
    const n = w.telegraphs.filter(t => t.shape === 'circle').length;
    assert.ok(n >= S.min, `only ${n} circles`);
  }
});

test('sea of fire circles do not overlap each other (50 tries)', () => {
  const S = BOSSES.fire.sea;
  for (let i = 0; i < 50; i++) {
    const p = createPlayer();
    const b = createBoss('fire');
    const w = createWorld(p, b);
    b.cd = 99;
    forceFire(b, w, 0.9);
    const c = w.telegraphs.filter(t => t.shape === 'circle');
    for (let a = 0; a < c.length; a++) for (let z = a + 1; z < c.length; z++) {
      assert.ok(Math.hypot(c[a].x - c[z].x, c[a].y - c[z].y) >= S.r * 2 - 1e-9, 'overlap');
    }
  }
});