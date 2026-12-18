// 보스 행동. 패턴 하나 = 제너레이터 함수 하나(function*).
//   yield 1.2  →  1.2초 기다린다
//   yield      →  다음 프레임까지 기다린다 (그 프레임의 dt 를 돌려받음)
// 그래서 패턴 코드를 위에서 아래로 "예고 → 기다림 → 공격 → 쉼" 순서대로 읽을 수 있다.
import { BOSSES, ARENA } from './data.js';
import { clamp, dirTo } from './engine.js';
import { meleeFan, circleSlam, lineThrow, radialShot, fanShot, homingHazard, fireField } from './patterns.js';

export function createBoss(id) {
  const d = BOSSES[id];
  return {
    id, name: d.name, r: d.r, hp: d.hp, maxHp: d.hp,
    x: ARENA.w / 2, y: ARENA.h * 0.3, z: 0,  // z = 공중 높이 (그리기용)
    face: { x: 0, y: 1 },
    pose: 'idle',          // 그리기용 자세
    act: null, wait: 0,    // 지금 실행 중인 행동(제너레이터)과 남은 대기 시간
    pattern: null,         // 지금 쓰는 큰 패턴 이름 (평소 공격 중이면 null)
    patternT: d.gap,       // 다음 큰 패턴까지 남은 시간
    cd: 0,                 // 평소 공격 쿨타임
    t: 0,                  // 등장한 뒤 흐른 시간
    nextTornado: 0,        // 바람 정령: 이 시각 전에는 회오리를 못 쓴다
    untargetable: false,   // 공중에 있어서 맞지 않음
    flash: 0,              // 맞았을 때 하얗게 번쩍
  };
}

const start = (b, gen, pattern = null) => { b.act = gen; b.wait = 0; b.pattern = pattern; };
const step = (b, dir, dist) => { b.x += dir.x * dist; b.y += dir.y * dist; };

// ---------------- 땅 골렘 ----------------

function golemNormal(b, w, dt) {
  const G = BOSSES.golem;
  const p = w.player;
  b.face = dirTo(b, p);
  b.moving = Math.hypot(p.x - b.x, p.y - b.y) > G.punch.reach;
  if (b.moving) step(b, b.face, G.speed * dt);       // 천천히 다가간다
  else if (b.cd <= 0) start(b, punch(b, w));         // 가까우면 주먹
}

function* punch(b, w) {
  const P = BOSSES.golem.punch;
  b.pose = 'raise';                                                 // 팔을 든다
  meleeFan(w, b, dirTo(b, w.player), P.range, P.arc, P.delay, P.dmg); // 앞쪽 빨간 부채꼴
  yield P.delay;                                                    // 0.5초 뒤 판정
  b.pose = 'punch';
  yield P.recover;
  b.cd = P.cd;
}

function* slam(b, w) {
  const S = BOSSES.golem.slam;
  const target = { x: w.player.x, y: w.player.y };          // 착지점은 지금 플레이어 위치로 고정
  circleSlam(w, target.x, target.y, S.r, S.delay, S.dmg);   // 착지점에 빨간 원
  b.pose = 'crouch';                                        // 앉아서 기를 모은다
  yield S.crouch;

  b.pose = 'jump';
  b.untargetable = true;
  const from = { x: b.x, y: b.y }, air = S.delay - S.crouch;
  for (let t = 0; t < air;) {                               // 공중에서 착지점까지 날아간다
    t += yield;
    const k = Math.min(1, t / air);
    b.x = from.x + (target.x - from.x) * k;
    b.y = from.y + (target.y - from.y) * k;
    b.z = Math.sin(k * Math.PI) * 50;
  }
  b.z = 0;
  b.untargetable = false;
  radialShot(w, b.x, b.y, S.shards, S.shardSpeed, S.shardDmg, { r: S.shardR, sprite: 'shard' }); // 돌조각 8방향
  b.pose = 'stun';
  yield S.rest;                                             // 착지 후 1초 멈춤 = 때릴 틈
}

function* throwRock(b, w) {
  const T = BOSSES.golem.throw;
  const dir = dirTo(b, w.player);                // 방향은 예고 시작 때 고정 → 옆으로 비키면 피함
  b.face = dir;
  b.pose = 'lift';                               // 큰 돌을 집어 든다
  lineThrow(w, b, dir, T.len, T.w, T.delay, 0);  // 빨간 직선은 경고만 (피해 0)
  yield T.delay;
  b.pose = 'throw';
  fanShot(w, b, dir, 1, 0, T.speed, T.dmg, { r: T.w / 2, sprite: 'rock' }); // 돌 1개를 그 직선으로 던진다 → 닿아야 피해
  yield T.recover;
}

// ---------------- 바람 정령 ----------------

function windNormal(b, w, dt) {
  const S = BOSSES.wind;
  const p = w.player;
  const dist = Math.hypot(p.x - b.x, p.y - b.y);
  b.face = dirTo(b, p);
  if (dist < S.keepAway) step(b, { x: -b.face.x, y: -b.face.y }, S.speed * dt); // 가까우면 뒤로 떠서 거리를 벌린다
  else if (dist > S.approach) step(b, b.face, S.speed * dt);                     // 너무 멀면 조금 다가온다
  b.moving = dist < S.keepAway || dist > S.approach;
  if (b.cd <= 0) start(b, windShard(b, w));                                      // 1.5초마다 파편
}

function* windShard(b, w) {
  const N = BOSSES.wind.shard;
  b.cd = N.every;                                  // 다음 파편까지
  const dir = dirTo(b, w.player);                  // 방향 고정
  b.face = dir;
  b.pose = 'charge';                               // 손에 바람이 모인다
  lineThrow(w, b, dir, N.len, N.w, N.delay, 0);    // 얇은 빨간 경고선
  yield N.delay;                                   // 0.4초
  fanShot(w, b, dir, 1, 0, N.speed, N.dmg, { r: N.r, color: '#c9fff0' });
}

function* gust(b, w) {
  const G = BOSSES.wind.gust;
  const dir = dirTo(b, w.player);                  // 방향 고정
  b.face = dir;
  b.pose = 'raise';                                // 한 팔을 든다
  meleeFan(w, b, dir, G.range, G.arc, G.delay, 0); // 넓은 빨간 부채꼴 (경고)
  yield G.delay;                                   // 1초
  const n = G.min + Math.floor(Math.random() * (G.max - G.min + 1)); // 파편 5~7개
  fanShot(w, b, dir, n, G.arc, G.speed, G.dmg, { r: G.r, color: '#9fe8c8', push: G.push });
  for (const s of w.shots.slice(-n)) {             // 파편마다 속도를 조금씩 다르게 (다양한 파편)
    const k = G.speedMin + Math.random() * (G.speedMax - G.speedMin);
    s.vx *= k;
    s.vy *= k;
  }
  b.pose = 'idle';
  yield G.recover;
}

function* tornado(b, w) {
  const T = BOSSES.wind.tornado;
  if (b.t < b.nextTornado) { yield* gust(b, w); return; }  // 회오리 쿨타임 중이면 돌풍을 대신 쓴다
  b.nextTornado = b.t + T.cd;
  b.pose = 'push';                                 // 두 팔을 앞으로 뻗는다
  const at = { x: b.x + b.face.x * T.spawnDist, y: b.y + b.face.y * T.spawnDist };
  circleSlam(w, at.x, at.y, T.r, T.delay, 0);      // 생길 자리에 회오리 크기 그대로 빨간 원 (경고)
  yield T.delay;
  homingHazard(w, at.x, at.y, T.speed, T.life, T.dmg, T.tickCd, { r: T.r });  // 6초 동안 따라다닌다
  b.pose = 'idle';
  yield T.recover;
}

// ---------------- 불 악마 ----------------

// 플레이어 자리 하나 + 그 주변 자리들, 반지름 r 원끼리 겹치지 않게 n 개 (경기장 안). 불바다·화염구가 같이 쓴다.
function spotsAround(p, n, r, spread) {
  const spots = [{ x: p.x, y: p.y }];
  for (let tries = 0; spots.length < n && tries < 100; tries++) {
    const a = Math.random() * Math.PI * 2, d = r * 2 + Math.random() * spread;
    const s = {
      x: clamp(p.x + Math.cos(a) * d, ARENA.wall + r, ARENA.w - ARENA.wall - r),
      y: clamp(p.y + Math.sin(a) * d, ARENA.wall + r, ARENA.h - ARENA.wall - r),
    };
    if (spots.every(o => Math.hypot(o.x - s.x, o.y - s.y) >= r * 2)) spots.push(s);  // 겹치면 다시 뽑는다
  }
  return spots;
}

function fireNormal(b, w, dt) {
  const F = BOSSES.fire;
  const p = w.player;
  b.face = dirTo(b, p);
  b.moving = Math.hypot(p.x - b.x, p.y - b.y) > F.stopDist;
  if (b.moving) step(b, b.face, F.speed * dt);       // 천천히 다가온다
  if (b.cd <= 0) {                                    // 3초마다 화염구 ↔ 연발 번갈아
    b.normalName = b.nextNormal || 'lob';
    b.nextNormal = b.normalName === 'lob' ? 'burst' : 'lob';
    start(b, b.normalName === 'lob' ? lobFire(b, w) : burstFire(b, w));
  }
}

function* lobFire(b, w) {
  const L = BOSSES.fire.lob;
  b.cd = BOSSES.fire.normalEvery;                     // 다음 평소 공격까지
  b.face = dirTo(b, w.player);
  b.pose = 'charge';                                  // 손에 불꽃이 모인다
  const n = L.min + Math.floor(Math.random() * (L.max - L.min + 1));  // 1~2개
  const spots = spotsAround(w.player, n, L.r, L.spread);
  for (const s of spots) {
    circleSlam(w, s.x, s.y, L.r, L.delay, L.dmg);     // 떨어질 자리에 빨간 원
    w.fx.push({ kind: 'lob', x: b.x, y: b.y - 10, tx: s.x, ty: s.y, t: L.delay, dur: L.delay }); // 포물선으로 날아가는 그림
  }
  yield L.delay;                                      // 떨어지는 순간 원 안이면 1
  for (const s of spots) w.fx.push({ kind: 'boom', x: s.x, y: s.y, r: L.r, t: 0.3, dur: 0.3 });
}

function* burstFire(b, w) {
  const U = BOSSES.fire.burst;
  b.cd = BOSSES.fire.normalEvery;
  const dir = dirTo(b, w.player);                     // 방향 고정
  b.face = dir;
  b.pose = 'charge';
  lineThrow(w, b, dir, U.len, U.w, U.delay, 0);       // 빨간 경고선
  yield U.delay;
  for (let i = 0; i < U.count; i++) {                 // 같은 방향으로 3발을 차례로
    fanShot(w, b, dir, 1, 0, U.speed, U.dmg, { r: U.r, sprite: 'fireball' });
    if (i < U.count - 1) yield U.interval;
  }
}

function* breath(b, w) {
  const B = BOSSES.fire.breath;
  const dir = dirTo(b, w.player);                     // 방향 고정 → 옆으로 비키면 피함
  b.face = dir;
  b.pose = 'inhale';                                  // 숨을 들이쉰다
  lineThrow(w, b, dir, B.len, B.w, B.delay, B.dmg);   // 빨간 직선, 1초 뒤 그 안에 있으면 2
  yield B.delay;
  b.pose = 'breath';                                  // 입으로 불을 뿜는다
  w.fx.push({ kind: 'breath', x: b.x, y: b.y, dir, len: B.len, w: B.w, t: 0.35, dur: 0.35 });
  yield B.recover;
}

function* seaOfFire(b, w) {
  const S = BOSSES.fire.sea;
  const p = w.player;
  b.pose = 'slam';                                    // 바닥을 내리친다
  const n = S.min + Math.floor(Math.random() * (S.max - S.min + 1));  // 원 3~4개
  const spots = spotsAround(p, n, S.r, S.spread);    // 하나는 플레이어 자리, 나머지는 주변 (안 겹침)
  for (const s of spots) circleSlam(w, s.x, s.y, S.r, S.delay, S.dmg);  // 빨간 원
  yield S.delay;                                      // 1.2초
  for (const s of spots) {                            // 불기둥이 솟고, 그 자리에 불 장판 8초
    w.fx.push({ kind: 'pillar', x: s.x, y: s.y, r: S.r, t: 0.4, dur: 0.4 });
    fireField(w, s.x, s.y, S.r, S.fieldLife, S.fieldDmg, S.fieldTick);
  }
  b.pose = 'idle';
  yield S.recover;
}

// ---------------- 공통 ----------------

const AI = {
  golem: { normal: golemNormal, patterns: { 강하: slam, 쓰로잉: throwRock } },
  wind: { normal: windNormal, patterns: { 돌풍: gust, 회오리: tornado } },
  fire: { normal: fireNormal, patterns: { 불뿜기: breath, 불바다: seaOfFire } },
};

export function updateBoss(b, w, dt) {
  if (b.hp <= 0) return;
  const def = AI[b.id], d = BOSSES[b.id];
  b.t += dt;
  b.patternT -= dt;
  b.cd -= dt;
  b.flash -= dt;
  b.moving = false;

  if (!b.act) {
    b.pose = 'idle';
    if (b.patternT <= 0) {                               // 쉬는 시간이 끝났으면 큰 패턴을 무작위로
      const names = Object.keys(def.patterns);
      const name = names[Math.floor(Math.random() * names.length)];
      start(b, def.patterns[name](b, w), name);
    } else {
      def.normal(b, w, dt);                              // 아니면 평소 행동
    }
  }

  // 실행 중인 행동을 기다림이 끝난 만큼 진행
  b.wait -= dt;
  while (b.act && b.wait <= 0) {
    const r = b.act.next(dt);
    if (r.done) {
      if (b.pattern) b.patternT = d.gap + Math.random() * d.gapRand; // 큰 패턴 뒤엔 최소 gap 초 쉼
      b.act = null;
      b.pattern = null;
    } else if (r.value === undefined) {
      b.wait = 0;
      break;
    } else {
      b.wait += r.value;
    }
  }

  b.x = clamp(b.x, ARENA.wall + b.r, ARENA.w - ARENA.wall - b.r);
  b.y = clamp(b.y, ARENA.wall + b.r, ARENA.h - ARENA.wall - b.r);
}
