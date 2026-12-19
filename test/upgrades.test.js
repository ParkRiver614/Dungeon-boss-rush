import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, UPGRADES } from '../src/data.js';
import { createPlayer, tryDash } from '../src/player.js';
import { UPGRADE, pickThree, preview } from '../src/upgrades.js';
import { SPRITES } from '../src/sprites.js';

const ids = Object.keys(UPGRADE);
const after = (id, setup = () => {}) => { const p = createPlayer(); setup(p); UPGRADE[id].apply(p); return p; };

test('TC-100 pickThree always gives 3 different upgrades, and every upgrade can show up', () => {
  const p = createPlayer(), seen = new Set();
  p.hp = 5;
  for (let i = 0; i < 500; i++) {
    const c = pickThree(p);
    assert.equal(new Set(c).size, 3);
    c.forEach(id => seen.add(id));
  }
  assert.deepEqual([...seen].sort(), [...ids].sort());
});

test('TC-101 heal is not offered at full HP (it would do nothing)', () => {
  const p = createPlayer();
  for (let i = 0; i < 500; i++) assert.ok(!pickThree(p).includes('heal'));
});

test('TC-102 each upgrade changes the player by the spec amount', () => {
  assert.equal(ids.length, 8);
  assert.equal(after('atk').atk, PLAYER.atk * 1.25);
  assert.ok(Math.abs(after('speed').speed - PLAYER.speed * 1.15) < 1e-9);
  assert.equal(after('skillCd').skillCd, PLAYER.skillCd * 0.75);
  assert.ok(Math.abs(after('skillDmg').skillMult - PLAYER.skillMult * 1.4) < 1e-9);
  assert.ok(Math.abs(after('iframe').iframe - (PLAYER.iframe + 0.1)) < 1e-9);

  const hp = after('maxHp', p => { p.hp = 3; });
  assert.deepEqual([hp.hp, hp.maxHp], [5, PLAYER.hp + 2]);
  assert.equal(after('heal', p => { p.hp = 3; }).hp, 7);
  assert.equal(after('heal', p => { p.hp = 9; }).hp, PLAYER.hp, 'never above max');
});

test('TC-103 the dash upgrade really allows two dashes in a row', () => {
  const p = after('dash');
  assert.ok(tryDash(p, { x: 1, y: 0 }) && tryDash(p, { x: 1, y: 0 }));
  assert.ok(!tryDash(p, { x: 1, y: 0 }));
});

test('TC-104 the same upgrade can be taken again: same step each time, cooldown never reaches 0', () => {
  const p = createPlayer();
  UPGRADE.atk.apply(p); UPGRADE.atk.apply(p);
  assert.equal(p.atk, PLAYER.atk * 1.5);
  for (let i = 0; i < 20; i++) UPGRADE.skillCd.apply(p);
  assert.ok(p.skillCd > 0);
});

test('upgrades never touch the base numbers, preview never touches the player', () => {
  const base = structuredClone(PLAYER), p = createPlayer(), before = structuredClone(p);
  for (const id of ids) {
    const [a, b] = preview(id, p);
    if (id !== 'heal') assert.notEqual(a, b, id);
  }
  assert.deepEqual(p, before);
  assert.deepEqual(PLAYER, base);
});

test('every upgrade has a name, a number in data.js and an icon', () => {
  for (const id of ids) assert.ok(UPGRADE[id].name && UPGRADE[id].desc && UPGRADES[id] > 0 && SPRITES[UPGRADE[id].icon], id);
});
