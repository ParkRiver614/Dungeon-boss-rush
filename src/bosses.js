// 보스 행동. 패턴 하나 = 제너레이터 함수 하나(function*).
//   yield 1.2  →  1.2초 기다린다
//   yield      →  다음 프레임까지 기다린다 (그 프레임의 dt 를 돌려받음)
// 그래서 패턴 코드를 위에서 아래로 "예고 → 기다림 → 공격 → 쉼" 순서대로 읽을 수 있다.
import { BOSSES, ARENA, ROAM } from './data.js';
import { clamp, dirTo, lineHit } from './engine.js';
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
    goal: null, goalT: 0,  // 돌아다닐 때 걸어가는 목적지 / 목적지를 다시 고를 때까지 남은 시간
    t: 0,                  // 등장한 뒤 흐른 시간
    nextTornado: 0,        // 바람 정령: 이 시각 전에는 회오리를 못 쓴다
    untargetable: false,   // 공중에 있어서 맞지 않음
    flash: 0,              // 맞았을 때 하얗게 번쩍
  };
}

const start = (b, gen, pattern = null) => { b.act = gen; b.wait = 0; b.pattern = pattern; };
const step = (b, dir, dist) => { b.x += dir.x * dist; b.y += dir.y * dist; };

// ---------------- 이동 ----------------

// 다음에 걸어갈 자리: 플레이어에게서 near~far 픽셀 떨어진 곳을 무작위로 여러 개 뽑고,
// 너무 가까운 자리나 플레이어에 막힌 자리는 버린다.
// 플레이어가 near 보다 가까우면 남은 것 중 가장 반대쪽을 고른다 → 구석에서는 벽을 따라 빠져나간다.
function pickGoal(b, p, near, far) {
  const toP = dirTo(b, p), m = ARENA.wall + b.r;
  const tooClose = Math.hypot(p.x - b.x, p.y - b.y) < near;
  let best = null, bestScore = Infinity;
  for (let i = 0; i < ROAM.tries; i++) {
    const a = Math.random() * Math.PI * 2, d = near + Math.random() * (far - near);
    const s = { x: clamp(p.x + Math.cos(a) * d, m, ARENA.w - m), y: clamp(p.y + Math.sin(a) * d, m, ARENA.h - m) };
    const len = Math.hypot(s.x - b.x, s.y - b.y), dir = dirTo(b, s);
    if (len < ROAM.minStep) continue;                                           // 거의 제자리
    if (lineHit({ x: b.x, y: b.y, dir, len, w: b.r * 2 }, p)) continue;         // 가는 길에 플레이어가 있다
    if (!tooClose) return s;
    const score = dir.x * toP.x + dir.y * toP.y;                                // 1 = 플레이어 쪽, -1 = 반대쪽
    if (score < bestScore) { best = s; bestScore = score; }
  }
  return best;
}

// 플레이어 주변 near~far 거리를 돌아다닌다. 도착하거나 ROAM.every 초가 지나면 목적지를 새로 고른다.
function roam(b, w, dt, { speed, near, far }) {
  b.goalT -= dt;
  if (!b.goal || b.goalT <= 0 || Math.hypot(b.goal.x - b.x, b.goal.y - b.y) <= speed * dt) {
    b.goal = pickGoal(b, w.player, near, far);
    b.goalT = ROAM.every;
  }
  b.moving = !!b.goal;
  if (b.goal) step(b, dirTo(b, b.goal), speed * dt);
}

// ---------------- 땅 골렘 ----------------

function golemNormal(b, w, dt) {
  const G = BOSSES.golem;
  const p = w.player;
  b.face = dirTo(b, p);
  b.moving = Math.hypot(p.x - b.x, p.y - b.y) > G.punch.reach;
  if (b.moving) step(b, b.face, G.speed * dt);       // 천천히 다가간다
  else if (b.cd <= 0) start(b, punch(b, w));         // 가까우면 주먹
  else roam(b, w, dt, G);                            // 주먹을 다시 쓸 때까지 자리를 옮긴다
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
  b.face = dirTo(b, w.player);
  roam(b, w, dt, BOSSES.wind);                       // 거리를 두고 떠다닌다. 다가오면 도망간다
  if (b.cd <= 0) start(b, windShard(b, w));          // shard.every 초마다 파편
}

function* windShard(b, w) {
  const N = BOSSES.wind.shard;
  b.cd = N.every;                                  // 다음 파편까지
  const dir = dirTo(b, w.player);                  // 방향 고정
  b.face = dir;
  b.pose = 'charge';                               // 손에 바람이 모인다
  lineThrow(w, b, dir, N.len, N.w, N.delay, 0);    // 얇은 빨간 경고선
  yield N.delay;                                   // 0.4초
  fanShot(w, b, dir, 1, 0, N.speed, N.dmg, { r: N.r, sprite: 'gale' });   // 빙글빙글 도는 바람 칼날
}

function* gust(b, w) {
  const G = BOSSES.wind.gust;
  const dir = dirTo(b, w.player);                  // 방향 고정
  b.face = dir;
  b.pose = 'raise';                                // 한 팔을 든다
  meleeFan(w, b, dir, G.range, G.arc, G.delay, G.dmg, G.push); // 넓은 빨간 부채꼴: 안에 있으면 피해 + 밀려남
  yield G.delay;                                   // delay 초
  w.fx.push({ kind: 'gust', x: b.x, y: b.y, dir, range: G.range, arc: G.arc, t: 0.35, dur: 0.35 }); // 바람이 휩쓰는 모습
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
  homingHazard(w, at.x, at.y, T.speed, T.life, T.dmg, T.tickCd, { r: T.r });  // life 초 동안 따라다닌다
  b.pose = 'idle';
  yield T.recover;
}

// ---------------- 불 악마 ----------------

// 플레이어 자리 하나 + 그 주변 자리들, 반지름 r 원끼리 겹치지 않게 n 개 (경기장 안). 불바다·화염구가 같이 쓴다.
function spotsAround(p, n, r, spread) {
  const spots = [{ x: p.x, y: p.y }];
  for (let tries = 0; spots.length < n && tries < 300; tries++) {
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
  b.face = dirTo(b, w.player);
  roam(b, w, dt, BOSSES.fire);                        // 플레이어 주변을 계속 돌아다닌다
  if (b.cd <= 0) {                                    // normalEvery 초마다 화염구 ↔ 연발 번갈아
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
  const n = L.min + Math.floor(Math.random() * (L.max - L.min + 1));  // min~max 개
  const spots = spotsAround(w.player, n, L.r, L.spread);
  for (const s of spots) {
    circleSlam(w, s.x, s.y, L.r, L.delay, L.dmg);     // 떨어질 자리에 빨간 원
    w.fx.push({ kind: 'lob', x: b.x, y: b.y - 10, tx: s.x, ty: s.y, t: L.delay, dur: L.delay }); // 포물선으로 날아가는 그림
  }
  for (let t = 0; t < L.delay;) {                     // 떨어질 때까지 멈추지 않고 걷는다 (원 안이면 1)
    const dt = yield;
    t += dt;
    b.face = dirTo(b, w.player);
    roam(b, w, dt, BOSSES.fire);
  }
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
  for (let i = 0; i < U.count; i++) {                 // 같은 방향으로 count 발을 차례로
    fanShot(w, b, dir, 1, 0, U.speed, U.dmg, { r: U.r, sprite: 'fireball' });
    if (i < U.count - 1) yield U.interval;
  }
}

function* breath(b, w) {
  const B = BOSSES.fire.breath;
  const dir = dirTo(b, w.player);                     // 방향 고정 → 옆으로 비키면 피함
  b.face = dir;
  b.pose = 'inhale';                                  // 숨을 들이쉰다
  lineThrow(w, b, dir, B.len, B.w, B.delay, B.dmg);   // 빨간 직선, delay 초 뒤 그 안에 있으면 2
  yield B.delay;
  b.pose = 'breath';                                  // 입으로 불을 뿜는다
  w.fx.push({ kind: 'breath', x: b.x, y: b.y, dir, len: B.len, w: B.w, t: 0.35, dur: 0.35 });
  yield B.recover;
}

function* seaOfFire(b, w) {
  const S = BOSSES.fire.sea;
  const p = w.player;
  b.pose = 'slam';                                    // 바닥을 내리친다
  const n = S.min + Math.floor(Math.random() * (S.max - S.min + 1));  // 원 min~max 개
  const spots = spotsAround(p, n, S.r, S.spread);    // 하나는 플레이어 자리, 나머지는 주변 (안 겹침)
  for (const s of spots) circleSlam(w, s.x, s.y, S.r, S.delay, S.dmg);  // 빨간 원
  yield S.delay;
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
