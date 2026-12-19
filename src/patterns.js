// 보스 패턴의 부품. 어느 보스든 이 함수들을 불러서 공격을 만든다.
// 그래서 마지막 보스(검사)도 앞 보스들의 패턴을 그대로 다시 쓸 수 있다.
import { ARENA } from './data.js';
import { circleHit, fanHit, lineHit, norm } from './engine.js';
import { damagePlayer, knockback } from './player.js';

const RAD = Math.PI / 180;

export const createWorld = (player, boss) => ({
  telegraphs: [], // 빨간 예고 범위 (시간이 다 되면 그 안에 있는 플레이어가 맞는다)
  shots: [],      // 날아가는 탄
  hazards: [],    // 바닥에 남는 것 (회오리, 불 장판)
  fx: [],         // 그리기만 하는 효과
  numbers: [],    // 떠오르는 데미지 숫자
  player, boss,
});

export function addNumber(world, x, y, text, color) {
  world.numbers.push({ x, y, text: String(text), color, t: 0.8 });
}

// 플레이어가 맞으면 true. 무적(회피 중/방금 맞음)이면 false.
function hurt(world, dmg) {
  const p = world.player;
  if (!damagePlayer(p, dmg)) return false;
  addNumber(world, p.x, p.y - 12, dmg, '#ff5b5b');
  return true;
}

// ---- 예고가 있는 공격: 빨간 범위를 delay 초 보여 준 뒤 판정 ----

function telegraph(world, shape, props, delay, dmg) {
  const t = { shape, ...props, t: 0, dur: delay, dmg };
  world.telegraphs.push(t);
  return t;
}

// 원 (강하 착지, 불바다 불기둥)
export const circleSlam = (world, x, y, r, delay, dmg) =>
  telegraph(world, 'circle', { x, y, r }, delay, dmg);

// 직선 (쓰로잉, 불 뿜기). 방향은 부르는 순간 고정된다.
export const lineThrow = (world, from, dir, len, w, delay, dmg) =>
  telegraph(world, 'line', { x: from.x, y: from.y, dir: norm(dir.x, dir.y), len, w }, delay, dmg);

// 앞쪽 부채꼴 (주먹, 베기, 돌풍). arc 는 도(degree).
// push 를 주면 맞은 플레이어가 부채꼴 중심 반대쪽으로 그만큼 밀려난다.
export const meleeFan = (world, from, dir, range, arc, delay, dmg, push = 0) =>
  telegraph(world, 'fan', { x: from.x, y: from.y, dir: norm(dir.x, dir.y), range, arc: arc * RAD, push }, delay, dmg);

// ---- 탄 ----

function shot(world, x, y, angle, speed, dmg, opts) {
  world.shots.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 4, dmg, color: '#ddd', ...opts });
}

// dir 을 가운데로 spread 도 안에 count 개를 고르게 퍼뜨려 쏜다.
export function fanShot(world, from, dir, count, spread, speed, dmg, opts = {}) {
  const mid = Math.atan2(dir.y, dir.x);
  for (let i = 0; i < count; i++) {
    const off = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * RAD;
    shot(world, from.x, from.y, mid + off, speed, dmg, opts);
  }
}

// (x,y)에서 사방으로 count 개를 같은 간격으로 쏜다.
export function radialShot(world, x, y, count, speed, dmg, opts = {}) {
  for (let i = 0; i < count; i++) shot(world, x, y, i * 2 * Math.PI / count, speed, dmg, opts);
}

// ---- 바닥에 남는 것 ----

// 플레이어를 speed 로 따라다니는 것 (회오리). life 초 뒤 사라지고, 닿으면 tickCd 초에 한 번 dmg.
export function homingHazard(world, x, y, speed, life, dmg, tickCd, opts = {}) {
  world.hazards.push({ kind: 'tornado', x, y, r: 14, speed, life, maxLife: life, dmg, tickCd, tickT: 0, ...opts });
}

// 제자리에 life 초 남는 불 장판. 밟고 있으면 tickCd 초에 한 번 dmg.
export function fireField(world, x, y, r, life, dmg, tickCd) {
  world.hazards.push({ kind: 'fire', x, y, r, speed: 0, life, maxLife: life, dmg, tickCd, tickT: 0 });
}

// ---- 매 프레임 ----

const HIT = { circle: circleHit, line: lineHit, fan: fanHit };

// 불 장판은 바닥에 있으니 발이 그려진 원 안에 들어왔을 때만, 회오리는 몸에 닿으면 맞는다.
const touches = (h, p) => h.kind === 'fire'
  ? Math.hypot(p.x - h.x, p.y + p.r - h.y) <= h.r
  : circleHit(h, p);

export function updateWorld(world, dt) {
  const p = world.player;

  for (const t of world.telegraphs) {
    t.t += dt;
    if (t.t >= t.dur) {
      if (t.dmg > 0 && HIT[t.shape](t, p) && hurt(world, t.dmg) && t.push) {   // dmg 0 = 경고만 하는 예고
        knockback(p, { x: p.x - t.x, y: p.y - t.y }, t.push);                  // 돌풍: 바깥쪽으로 밀려남
      }
      world.fx.push({ kind: 'flash', tg: t, t: 0.15 });
    }
  }
  world.telegraphs = world.telegraphs.filter(t => t.t < t.dur);

  for (const s of world.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    // 무적이면 탄이 몸을 그냥 통과한다 (회피로 뚫고 지나가기).
    if (circleHit(s, p) && hurt(world, s.dmg)) s.dead = true;
  }
  // 경기장 밖으로 나간 탄은 지운다 (오래 싸워도 느려지지 않게).
  world.shots = world.shots.filter(s => !s.dead && s.x > -20 && s.x < ARENA.w + 20 && s.y > -20 && s.y < ARENA.h + 20);

  for (const h of world.hazards) {
    h.life -= dt;
    h.tickT -= dt;
    if (h.speed) {                                           // 플레이어 쪽으로 천천히 따라간다
      const d = norm(p.x - h.x, p.y - h.y);
      h.x += d.x * h.speed * dt;
      h.y += d.y * h.speed * dt;
    }
    if (h.tickT <= 0 && touches(h, p) && hurt(world, h.dmg)) h.tickT = h.tickCd;
  }
  world.hazards = world.hazards.filter(h => h.life > 0);

  for (const f of world.fx) f.t -= dt;
  world.fx = world.fx.filter(f => f.t > 0);
  for (const n of world.numbers) { n.t -= dt; n.y -= 24 * dt; }
  world.numbers = world.numbers.filter(n => n.t > 0);

  // 보스 몸과 겹치면 플레이어를 밖으로 밀어낸다 (몸 접촉 피해는 없음).
  const b = world.boss;
  if (b && b.hp > 0 && !b.untargetable && circleHit(b, p)) {
    const d = norm(p.x - b.x, p.y - b.y);
    const n = d.x || d.y ? d : { x: 0, y: 1 };
    p.x = b.x + n.x * (b.r + p.r);
    p.y = b.y + n.y * (b.r + p.r);
  }
}
