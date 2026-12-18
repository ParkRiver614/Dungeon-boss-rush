import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, circleHit, clamp, createInput, toCanvas } from '../src/engine.js';
import { INPUT } from '../src/data.js';

test('norm(0,0) is zero, not NaN', () => {
  assert.deepEqual(norm(0, 0), { x: 0, y: 0 });
});

test('norm(3,4) has length 1', () => {
  const n = norm(3, 4);
  assert.ok(Math.abs(Math.hypot(n.x, n.y) - 1) < 1e-9);
});

test('circleHit is true when circles just touch', () => {
  assert.equal(circleHit({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 5 }), true);
  assert.equal(circleHit({ x: 0, y: 0, r: 5 }, { x: 10.1, y: 0, r: 5 }), false);
});

test('clamp keeps value in range', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
});

// ---- createInput: 가짜 DOM 과 가짜 시계로 확인 ----
function fakeDom() {
  const on = {}, win = {};
  globalThis.addEventListener = (n, f) => ((win[n] ||= []).push(f));
  const canvas = {
    width: 640, height: 360,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 360 }),
    addEventListener: (n, f) => ((on[n] ||= []).push(f)),
  };
  const fire = (list, e) => list.forEach(f => f({ preventDefault() {}, ...e }));
  return {
    canvas,
    click: button => fire(on.mousedown, { button, clientX: 0, clientY: 0 }),
    key: code => { fire(win.keydown, { code }); fire(win.keyup, { code }); },
  };
}

test('a click is used if read within the buffer time', () => {
  let now = 0;
  const dom = fakeDom(), input = createInput(dom.canvas, () => now);
  dom.click(2);
  now += INPUT.buffer * 1000 - 10;
  assert.equal(input.consumeClick(2), true);
  assert.equal(input.consumeClick(2), false);      // 한 번만
});

test('a stale click expires instead of firing later (#9)', () => {
  let now = 0;
  const dom = fakeDom(), input = createInput(dom.canvas, () => now);
  dom.click(2);
  now += 3000;                                     // 쿨타임 동안 안 꺼냄
  assert.equal(input.consumeClick(2), false);
});

test('a stale key press expires too (Enter during fight does not restart on death)', () => {
  let now = 0;
  const dom = fakeDom(), input = createInput(dom.canvas, () => now);
  dom.key('Enter');
  now += 3000;
  assert.equal(input.pressed('Enter'), false);
  dom.key('Enter');
  assert.equal(input.pressed('Enter'), true);
});
test('toCanvas returns game coords even when the canvas is drawn at a higher resolution', () => {
  const canvas = { width: 1920, height: 1080, getBoundingClientRect: () => ({ left: 10, top: 20, width: 1280, height: 720 }) };
  assert.deepEqual(toCanvas(canvas, 10 + 640, 20 + 360), { x: 320, y: 180 });
});