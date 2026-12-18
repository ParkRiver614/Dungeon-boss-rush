import { PLAYER, ARENA } from './data.js';
import { clamp, norm } from './engine.js';

const RAD = Math.PI / 180;

export function createPlayer() {
  return {
    ...PLAYER,
    x: ARENA.w / 2, y: ARENA.h * 0.75,
    maxHp: PLAYER.hp, dashMax: PLAYER.dashes,
    face: { x: 0, y: -1 },     // 마우스 쪽 방향
    dashDir: { x: 0, y: 0 },
    atkT: 0, skillT: 0,        // 공격/스킬 남은 쿨타임
    dashT: 0, dashCdT: 0,      // 대시 남은 시간 / 다음 회피 충전까지
    invT: 0,                   // 남은 무적 시간
    swing: null,               // 그리기용: 마지막 공격
  };
}

export function tryDash(p, dir) {
  if (p.dashes < 1 || (!dir.x && !dir.y)) return false;
  if (p.dashes === p.dashMax) p.dashCdT = PLAYER.dashCd;
  p.dashes--;
  p.dashDir = norm(dir.x, dir.y);
  p.dashT = PLAYER.dashTime;
  p.invT = Math.max(p.invT, p.iframe);
  return true;
}

export function damagePlayer(p, n) {
  if (p.invT > 0 || p.hp <= 0) return false;
  p.hp = Math.max(0, p.hp - n);
  p.invT = PLAYER.hitInv;
  return true;
}

// 이동·회피·공격을 처리한다. 이번 프레임에 휘두른 공격이 있으면 그 공격을 돌려준다.
export function updatePlayer(p, input, dt) {
  p.atkT -= dt; p.skillT -= dt; p.invT -= dt; p.dashT -= dt;
  if (p.swing) p.swing.t -= dt;
  if (p.dashes < p.dashMax && (p.dashCdT -= dt) <= 0) {
    p.dashes++;
    p.dashCdT += PLAYER.dashCd;
  }

  const k = input.keys;
  const move = norm(
    (k.has('KeyD') || k.has('ArrowRight')) - (k.has('KeyA') || k.has('ArrowLeft')),
    (k.has('KeyS') || k.has('ArrowDown')) - (k.has('KeyW') || k.has('ArrowUp')),
  );
  p.face = norm(input.mouse.x - p.x, input.mouse.y - p.y);
  if (!p.face.x && !p.face.y) p.face = { x: 0, y: -1 };

  if (input.pressed('Space')) tryDash(p, move.x || move.y ? move : p.face);

  const dashing = p.dashT > 0;
  const v = dashing ? PLAYER.dashSpeed : p.speed;
  const d = dashing ? p.dashDir : move;
  const m = ARENA.wall + p.r;
  p.x = clamp(p.x + d.x * v * dt, m, ARENA.w - m);
  p.y = clamp(p.y + d.y * v * dt, m, ARENA.h - m);

  // 쿨타임이 끝났을 때만 클릭을 꺼내 쓴다 → 조금 일찍 누른 클릭도 씹히지 않는다.
  let swing = null;
  if (p.skillT <= 0 && input.consumeClick(2)) {
    p.skillT = p.skillCd;
    swing = { range: PLAYER.skillRange, arc: PLAYER.skillArc * RAD, dmg: Math.round(p.atk * p.skillMult), skill: true };
  } else if (p.atkT <= 0 && input.consumeClick(0)) {
    p.atkT = PLAYER.atkCd;
    swing = { range: PLAYER.atkRange, arc: PLAYER.atkArc * RAD, dmg: Math.round(p.atk), skill: false };
  }
  if (swing) {
    Object.assign(swing, { x: p.x, y: p.y, dir: { ...p.face }, t: 0.12 });
    p.swing = swing;
  }
  return swing;
}

// 공격 부채꼴이 원(보스)에 닿았는지
export function swingHits(s, c) {
  const dx = c.x - s.x, dy = c.y - s.y, dist = Math.hypot(dx, dy);
  if (dist > s.range + c.r) return false;
  if (dist <= c.r) return true;
  const cos = (dx * s.dir.x + dy * s.dir.y) / dist;
  return Math.acos(clamp(cos, -1, 1)) <= s.arc / 2 + Math.asin(Math.min(1, c.r / dist));
}
