import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, respawn } from '../src/player.js';
import { UPGRADE } from '../src/upgrades.js';

// 8종을 모두 고른 뒤 죽은 플레이어
const dead = () => {
  const p = createPlayer();
  for (const id in UPGRADE) UPGRADE[id].apply(p);
  Object.assign(p, { hp: 0, dashes: 0, skillT: 3, knockT: 0.1, invT: 0.5 });
  return p;
};

test('TC-110 normal mode keeps every upgrade after death, with full HP and cooldowns ready', () => {
  const d = dead(), p = respawn(d);
  // 업그레이드가 바꾸는 값을 upgrades.js 에서 직접 찾는다 → 새 업그레이드를 넣고 respawn 을 빠뜨리면 실패한다
  const base = createPlayer(), changed = new Set();
  base.hp = 1;
  for (const id in UPGRADE) {
    const q = { ...base };
    UPGRADE[id].apply(q);
    for (const k in q) if (q[k] !== base[k] && k !== 'hp' && k !== 'dashes') changed.add(k);
  }
  assert.equal(changed.size, 7);
  for (const k of changed) assert.equal(p[k], d[k], k);
  assert.equal(p.hp, p.maxHp);
  assert.equal(p.dashes, p.dashMax);
  assert.deepEqual([p.skillT, p.knockT, p.invT], [0, 0, 0]);
});
