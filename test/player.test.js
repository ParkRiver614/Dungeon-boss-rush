import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, updatePlayer, damagePlayer, tryDash } from '../src/player.js';
import { PLAYER } from '../src/data.js';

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
