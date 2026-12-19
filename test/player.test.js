import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, updatePlayer, damagePlayer, tryDash, cooldowns, cdText } from '../src/player.js';
import { PLAYER } from '../src/data.js';
import { fanHit } from '../src/engine.js';

const fakeInput = (...codes) => ({
  keys: new Set(codes), mouse: { x: 0, y: 0 },
  pressed: () => false, consumeClick: () => false,
});

test('diagonal movement is as fast as straight movement', () => {
  const a = createPlayer(), b = createPlayer();
  const ax = a.x, ay = a.y, bx = b.x, by = b.y;
  updatePlayer(a, fakeInput('KeyD'), 0.1);
  updatePlayer(b, fakeInput('KeyD', 'KeyS'), 0.1);
  const da = Math.hypot(a.x - ax, a.y - ay), db = Math.hypot(b.x - bx, b.y - by);
  assert.ok(Math.abs(da - db) < 1e-9);
  assert.ok(Math.abs(da - PLAYER.speed * 0.1) < 1e-9);
});

test('no damage during dash iframes, damage after', () => {
  const p = createPlayer();
  assert.equal(tryDash(p, { x: 1, y: 0 }), true);
  assert.equal(damagePlayer(p, 1), false);
  assert.equal(p.hp, PLAYER.hp);
  updatePlayer(p, fakeInput(), PLAYER.iframe + 0.01);
  assert.equal(damagePlayer(p, 1), true);
  assert.equal(p.hp, PLAYER.hp - 1);
});

test('dash is refused while on cooldown, allowed after', () => {
  const p = createPlayer();
  assert.equal(tryDash(p, { x: 1, y: 0 }), true);
  assert.equal(tryDash(p, { x: 1, y: 0 }), false);
  for (let t = 0; t < PLAYER.dashCd + 0.05; t += 0.05) updatePlayer(p, fakeInput(), 0.05);
  assert.equal(tryDash(p, { x: 1, y: 0 }), true);
});

test('cooldown icons: full right after use, empty when ready', () => {
  const p = createPlayer();
  const [skill0, dash0] = cooldowns(p);
  assert.equal(skill0.frac, 0);
  assert.equal(dash0.frac, 0);

  const input = { ...fakeInput(), consumeClick: b => b === 2 };
  updatePlayer(p, input, 0.01);                 // 스킬 사용
  tryDash(p, { x: 1, y: 0 });                   // 회피 사용
  const [skill, dash] = cooldowns(p);
  assert.ok(skill.frac > 0.99 && Math.abs(skill.left - PLAYER.skillCd) < 1e-9);
  assert.equal(dash.frac, 1);

  updatePlayer(p, fakeInput(), PLAYER.skillCd / 2);
  assert.ok(Math.abs(cooldowns(p)[0].frac - 0.5) < 1e-9);
});

test('cooldown text: whole seconds above 1, tenths below, never ".0"', () => {
  assert.equal(cdText(3.2), '4');
  assert.equal(cdText(1), '1');
  assert.equal(cdText(0.96), '1');
  assert.equal(cdText(0.42), '.5');
  assert.equal(cdText(0.01), '.1');
});
test('basic attack reaches a boss whose edge is 44px away (longer reach)', () => {
  const p = createPlayer();
  const input = { ...fakeInput(), consumeClick: b => b === 0, mouse: { x: p.x + 100, y: p.y } };
  const swing = updatePlayer(p, input, 0.01);
  assert.ok(swing && !swing.skill);
  const boss = { x: p.x + 44 + 18, y: p.y, r: 18 };
  assert.equal(fanHit(swing, boss), true);
  assert.equal(fanHit(swing, { ...boss, x: boss.x + 10 }), false, 'but not unlimited');
});

test('TC-067 a dash is invincible from start to finish, and the glow lasts exactly as long', () => {
  assert.ok(PLAYER.iframe >= PLAYER.dashTime, 'invincibility must cover the whole dash');
  const p = createPlayer();
  tryDash(p, { x: 1, y: 0 });
  const still = { keys: new Set(), mouse: { x: 0, y: 0 }, pressed: () => false, consumeClick: () => false };
  for (let t = 0; t < 0.6; t += 1 / 60) {
    const hp = p.hp;
    damagePlayer(p, 1);
    const hurt = p.hp < hp;
    assert.equal(hurt, p.dashInvT <= 0, `at ${t.toFixed(2)}s`);
    if (hurt) break;
    updatePlayer(p, still, 1 / 60);
  }
  assert.equal(p.hp, p.maxHp - 1);
});
