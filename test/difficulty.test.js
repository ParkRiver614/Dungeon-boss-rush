// 난이도 곡선: 뒤에 나오는 보스일수록 어려워야 한다.
// 수치를 바꿔도 이 순서가 깨지지 않는지 지킨다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_ORDER, BOSSES, PLAYER, ARENA } from '../src/data.js';
import { createPlayer } from '../src/player.js';
import { createBoss, updateBoss } from '../src/bosses.js';
import { createWorld, updateWorld } from '../src/patterns.js';

// 원을 그리며 계속 움직이는 봇(회피 안 씀)이 받는 1분당 피해. 보스가 주는 압박의 대략적인 크기.
function pressure(id, runs = 6, secs = 60) {
  const dt = 1 / 60;
  let total = 0;
  for (let run = 0; run < runs; run++) {
    const p = createPlayer(), b = createBoss(id), w = createWorld(p, b);
    let ang = run;
    for (let t = 0; t < secs; t += dt) {
      ang += (PLAYER.speed / 110) * dt;
      p.x = ARENA.w / 2 + Math.cos(ang) * 110;
      p.y = ARENA.h / 2 + Math.sin(ang) * 110 * 0.9;
      p.invT -= dt;                    // updatePlayer 를 안 부르므로 맞은 뒤 무적을 직접 줄인다
      const before = p.hp;
      updateBoss(b, w, dt);
      updateWorld(w, dt);
      total += before - p.hp;
      p.hp = p.maxHp;
    }
  }
  return total / runs / (secs / 60);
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

test('later bosses put more pressure on a moving player', () => {
  const p = BOSS_ORDER.map(id => [id, pressure(id)]);
  for (let i = 1; i < p.length; i++) {
    assert.ok(p[i][1] > p[i - 1][1], `pressure ${p.map(([id, v]) => `${id} ${v.toFixed(1)}`).join(', ')}`);
  }
});
