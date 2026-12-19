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
    dashInvT: 0,               // 그리기용: 그중 대시로 얻은 무적의 남은 시간
    knockV: { x: 0, y: 0 }, knockT: 0,  // 밀려나는 속도 / 남은 시간
    swing: null,               // 그리기용: 마지막 공격
  };
}

// 일반 모드에서 죽은 뒤 다시 도전할 플레이어: 고른 업그레이드는 남고, 체력·회피·쿨타임은 가득 찬다.
const UPGRADED = ['atk', 'dashMax', 'maxHp', 'skillMult', 'skillCd', 'speed', 'iframe'];
export function respawn(dead) {
  const p = createPlayer();
  for (const k of UPGRADED) p[k] = dead[k];
  p.hp = p.maxHp;
  p.dashes = p.dashMax;
  return p;
}

export function tryDash(p, dir) {
  if (p.dashes < 1 || (!dir.x && !dir.y)) return false;
  if (p.dashes === p.dashMax) p.dashCdT = PLAYER.dashCd;
  p.dashes--;
  p.dashDir = norm(dir.x, dir.y);
  p.dashT = PLAYER.dashTime;
  p.invT = Math.max(p.invT, p.iframe);
  p.dashInvT = p.iframe;
  return true;
}

// dir 방향으로 dist 만큼, knockTime 동안 부드럽게 밀려난다.
export function knockback(p, dir, dist) {
  const d = norm(dir.x, dir.y);
  p.knockV = { x: d.x * dist / PLAYER.knockTime, y: d.y * dist / PLAYER.knockTime };
  p.knockT = PLAYER.knockTime;
}

export function damagePlayer(p, n) {
  if (p.invT > 0 || p.hp <= 0) return false;
  p.hp = Math.max(0, p.hp - n);
  p.invT = PLAYER.hitInv;
  return true;
}

// 아이콘에 쓸 남은 시간 글자: 1초 이상은 올림한 초, 1초 미만은 0.1초 단위(".5"). ".0"은 나오지 않는다.
export function cdText(left) {
  const tenths = Math.ceil(left * 10);
  return tenths >= 10 ? String(Math.ceil(left)) : '.' + tenths;
}

// 버프 아이콘용: frac = 가려질 비율(1 = 막 썼음, 0 = 쓸 수 있음), left = 남은 초
export function cooldowns(p) {
  const dashEmpty = p.dashes < 1;
  return [
    { icon: 'iconSkill', frac: clamp(p.skillT / p.skillCd, 0, 1), left: Math.max(0, p.skillT) },
    { icon: 'iconDash', frac: dashEmpty ? clamp(p.dashCdT / PLAYER.dashCd, 0, 1) : 0, left: dashEmpty ? p.dashCdT : 0, count: p.dashMax > 1 ? p.dashes : 0 },
  ];
}

// 이동·회피·공격을 처리한다. 이번 프레임에 휘두른 공격이 있으면 그 공격을 돌려준다.
export function updatePlayer(p, input, dt) {
  p.atkT -= dt; p.skillT -= dt; p.invT -= dt; p.dashInvT -= dt; p.dashT -= dt;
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
  p.moving = !!(move.x || move.y);
  p.face = norm(input.mouse.x - p.x, input.mouse.y - p.y);
  if (!p.face.x && !p.face.y) p.face = { x: 0, y: -1 };

  if (input.pressed('Space')) tryDash(p, move.x || move.y ? move : p.face);

  const dashing = p.dashT > 0;
  const v = dashing ? PLAYER.dashSpeed : p.speed;
  const d = dashing ? p.dashDir : move;
  const kt = clamp(p.knockT, 0, dt);           // 이번 프레임에 밀려날 시간
  p.knockT -= dt;
  const m = ARENA.wall + p.r;                  // 벽 밖으로는 못 나간다
  p.x = clamp(p.x + d.x * v * dt + p.knockV.x * kt, m, ARENA.w - m);
  p.y = clamp(p.y + d.y * v * dt + p.knockV.y * kt, m, ARENA.h - m);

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
    Object.assign(swing, { x: p.x, y: p.y, dir: { ...p.face }, t: PLAYER.swingTime, dur: PLAYER.swingTime });
    p.swing = swing;
  }
  return swing;
}
