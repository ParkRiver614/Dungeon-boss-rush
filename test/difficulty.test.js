// 난이도 곡선: 뒤에 나오는 보스일수록 어려워야 한다.
// 수치를 바꿔도 이 순서가 깨지지 않는지 지킨다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_ORDER, BOSSES, PLAYER, ARENA } from '../src/data.js';
import { circleHit, clamp, fanHit, lineHit, norm } from '../src/engine.js';
import { createPlayer, updatePlayer } from '../src/player.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createWorld, updateWorld } from '../src/patterns.js';

const HIT = { circle: circleHit, line: lineHit, fan: fanHit };
const REACT = 0.35;                                    // 공격을 보고 나서 피하기 시작할 때까지 (사람 반응 속도 정도)

// 사람처럼 싸우는 봇: 공격이 보이면 REACT 초 뒤부터 피하고, 안전하면 붙어서 기본 공격을 한다.
// 보스를 잡을 때까지 잃은 체력을 돌려준다 (죽지 않게 체력은 계속 채운다).
// 맴돌기만 하는 봇으로 재면 "붙어서 때리기 쉬운 보스"를 어렵다고 잘못 판단한다.
function fight(id) {
  const dt = 1 / 60, seen = new Map();
  const p = createPlayer(), b = createBoss(id), w = createWorld(p, b), m = ARENA.wall + p.r;
  let lost = 0;
  for (let t = 0; b.hp > 0 && t < 180; t += dt) {
    for (const o of [...w.telegraphs, ...w.shots, ...w.hazards]) if (!seen.has(o)) seen.set(o, t);
    const known = o => t - seen.get(o) >= REACT;
    const danger = c =>
      w.telegraphs.filter(g => known(g) && HIT[g.shape](g, c)).length * 10 +
      w.hazards.filter(g => known(g) && circleHit(g, c)).length * 10 +
      w.shots.filter(g => known(g) && [0.05, 0.1, 0.2, 0.3].some(k => circleHit({ x: g.x + g.vx * k, y: g.y + g.vy * k, r: g.r }, c))).length * 8;

    let best = null, bestScore = Infinity;             // 8방향 + 제자리 중 가장 안전하고 보스에 가까운 쪽
    for (const dx of [0, 1, -1]) for (const dy of [0, 1, -1]) {
      const d = norm(dx, dy);
      let score = 0;
      for (const k of [0.12, 0.3]) {
        const c = { x: clamp(p.x + d.x * p.speed * k, m, ARENA.w - m), y: clamp(p.y + d.y * p.speed * k, m, ARENA.h - m), r: p.r + 3 };
        const dist = Math.hypot(b.x - c.x, b.y - c.y);
        score += danger(c) + Math.max(0, dist - b.r - 38) * 0.02 + Math.max(0, b.r + 12 - dist) * 0.1;
      }
      if (score < bestScore - 1e-6) { bestScore = score; best = [dx, dy]; }
    }
    const keys = new Set([['KeyA', '', 'KeyD'][best[0] + 1], ['KeyW', '', 'KeyS'][best[1] + 1]]);
    const inReach = Math.hypot(b.x - p.x, b.y - p.y) < PLAYER.atkRange + b.r;
    const swing = updatePlayer(p, { keys, mouse: b, pressed: () => false, consumeClick: btn => btn === 0 && inReach }, dt);
    if (swing && !b.untargetable && fanHit(swing, b)) b.hp -= swing.dmg;
    updateBoss(b, w, dt);
    const before = p.hp;
    updateWorld(w, dt);
    lost += before - p.hp;
    p.hp = p.maxHp;
  }
  return lost;
}

// 무작위를 고정해서 매번 같은 결과가 나오게 한다 (가끔 실패하는 테스트 방지)
function seeded(fn) {
  const real = Math.random;
  let s = 1;
  Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
  try { return fn(); } finally { Math.random = real; }
}

const rest = id => BOSSES[id].gap + BOSSES[id].gapRand / 2;   // 큰 패턴 사이 평균 휴식

test('later bosses have more HP (longer fights)', () => {
  for (let i = 1; i < BOSS_ORDER.length; i++) {
    const a = BOSS_ORDER[i - 1], b = BOSS_ORDER[i];
    assert.ok(BOSSES[b].hp > BOSSES[a].hp, `${b} hp ${BOSSES[b].hp} <= ${a} hp ${BOSSES[a].hp}`);
  }
});

test('later bosses rest less between big patterns', () => {
  for (let i = 1; i < BOSS_ORDER.length; i++) {
    const a = BOSS_ORDER[i - 1], b = BOSS_ORDER[i];
    assert.ok(rest(b) < rest(a), `${b} rests ${rest(b)}s, ${a} rests ${rest(a)}s`);
  }
});

test('TC-082 later bosses cost a fighting player more HP', () => {
  const N = 60;
  const p = seeded(() => BOSS_ORDER.map(id => [id, Array.from({ length: N }, () => fight(id)).reduce((a, b) => a + b) / N]));
  const all = p.map(([id, v]) => `${id} ${v.toFixed(1)}`).join(', ');
  for (let i = 1; i < p.length; i++) assert.ok(p[i][1] > p[i - 1][1], `HP lost per fight: ${all}`);
  console.log(`HP lost per fight: ${all}`);
});
