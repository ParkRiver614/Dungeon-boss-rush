import { ARENA, BOSS_ORDER, STAGE } from './data.js';
import { createInput, fanHit } from './engine.js';
import { createPlayer, respawn, updatePlayer, cooldowns, cdText } from './player.js';
import { createBoss, updateBoss } from './bosses.js';
import { createWorld, updateWorld, addNumber } from './patterns.js';
import { UPGRADE, pickThree, preview } from './upgrades.js';
import { SPRITES, drawSprite, drawPlayer, drawGolem, drawWind, drawTornado, drawFire, drawFireField } from './sprites.js';

import { drawBackground } from './background.js';
import { drawEnding, endingReady } from './ending.js';

const DRAW_BOSS = { golem: drawGolem, wind: drawWind, fire: drawFire };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// 캔버스는 고해상도(index.html), 그리는 코드는 게임 좌표(640x360) 그대로 쓴다.
// 글씨는 선명해지고, 픽셀 그림은 아래 설정 덕분에 각진 픽셀 그대로 커진다.
ctx.setTransform(canvas.width / ARENA.w, 0, 0, canvas.height / ARENA.h, 0, 0);
ctx.imageSmoothingEnabled = false;   // 픽셀 그림이 흐려지지 않게
const input = createInput(canvas);
let time = 0;                        // 애니메이션용 시계

// 테스트용 주소: ?boss=wind 그 보스부터, ?mode=hard 하드코어로 (둘 다 시작 화면을 건너뛴다)
const query = new URLSearchParams(location.search);
const firstBoss = Math.max(0, BOSS_ORDER.indexOf(query.get('boss')));

// 화면: title(모드 고르기) → battle(보스전, 업그레이드) → ending(보물방) → title
let scene = 'title', mode = 'normal';
let runT = 0, clearT = 0, endT = 0;      // 이번 도전에 싸운 시간 / 마지막 보스를 잡은 뒤 / 보물방에 들어온 뒤

let player, boss, world, stage;
let intro = 0;                           // 남은 준비 시간 (보스 이름 카드를 보여 준다)
let choices = null, pickT = 0;           // 보스를 잡은 뒤 고를 업그레이드 3개 / 고를 수 있을 때까지 남은 시간
function startStage(i) {                 // i번째 보스와 싸움 시작 (플레이어 체력은 그대로)
  stage = i;
  intro = STAGE.intro;
  choices = null;
  clearT = 0;
  const fresh = createPlayer();
  player.x = fresh.x; player.y = fresh.y;
  boss = createBoss(BOSS_ORDER[i]);
  world = createWorld(player, boss);
  input.clear();
}
function startRun(m) {                   // 시작 화면에서 모드를 골랐다
  mode = m;
  scene = 'battle';
  paused = false;
  runT = 0;
  player = createPlayer();
  startStage(firstBoss);
}
function retry() {                       // 죽은 뒤 다시: 일반은 싸우던 보스부터(업그레이드 유지), 하드코어는 완전히 처음부터
  if (mode === 'hard') return startRun(mode);
  player = respawn(player);
  startStage(stage);
}
function goTitle() {
  scene = 'title';
  paused = false;
  openMenu();
}

// 주소 끝에 ?e2e 를 붙이면 자동 테스트(Playwright)가 게임 상태를 읽을 수 있다.
if (query.has('e2e')) {
  window.__game = { get player() { return player; }, get boss() { return boss; }, get world() { return world; }, get intro() { return intro; },
                    get choices() { return choices; }, get pickReady() { return !!choices && pickT <= 0; },
                    get scene() { return scene; }, get mode() { return mode; }, get paused() { return paused; }, get help() { return help; }, get sel() { return sel; }, get shaking() { return shakeT > 0; }, get runT() { return runT; }, get endReady() { return endingReady(endT); } };
}

function update(dt) {
  if (scene === 'battle' && player.hp > 0 && input.pressed('Escape')) setPaused(!paused);
  if (paused) return updateMenu(PAUSE_MENU, PAUSE_TOP)?.run();      // 게임 시간이 전부 멈춘다
  time += dt;
  if (scene === 'title') return updateTitle();
  if (scene === 'ending') {
    endT += dt;
    if (endingReady(endT) && input.pressed('Enter')) goTitle();
    return;
  }
  shakeT -= dt;                          // 보스가 죽은 뒤에도 줄어야 흔들림이 멈춘다
  if (player.hp <= 0) {
    if (input.pressed('Enter')) retry();
    else if (input.pressed('Escape')) goTitle();
    return;
  }
  if (boss.hp <= 0) {
    if (stage + 1 < BOSS_ORDER.length) updatePick(dt);
    else if ((clearT += dt) >= STAGE.clearDelay) { scene = 'ending'; endT = 0; input.clear(); }  // 마지막 보스 → 보물방
    return;
  }
  runT += dt;
  if (intro > 0) intro -= dt;
  const ready = intro <= 0;              // 준비 시간이 끝났는가
  const swing = updatePlayer(player, input, dt);   // 플레이어는 준비 시간에도 움직일 수 있다
  if (swing) {
    const hit = ready && !boss.untargetable && fanHit(swing, boss);   // 준비 시간엔 보스가 안 맞는다
    if (hit) {
      boss.hp = Math.max(0, boss.hp - swing.dmg);
      boss.flash = 0.08;
      addNumber(world, boss.x, boss.y - boss.r - boss.z, swing.dmg, swing.skill ? '#ffd166' : '#ffffff');
    }
    attackFx(swing, hit);
  }
  if (ready) updateBoss(boss, world, dt);   // 준비 시간엔 보스가 움직이지도 공격하지도 않는다
  updateWorld(world, dt);
}

// ---- 업그레이드 고르기 (카드 위치는 그리기용 숫자) ----

const CARD = { w: 150, h: 160, gap: 20, y: 112 };
const cardX = i => ARENA.w / 2 + (i - 1) * (CARD.w + CARD.gap) - CARD.w / 2;
const inside = (x, y, w, h) => input.mouse.x >= x && input.mouse.x <= x + w && input.mouse.y >= y && input.mouse.y <= y + h;
const hovered = () => choices.findIndex((_, i) => inside(cardX(i), CARD.y, CARD.w, CARD.h));

function updatePick(dt) {
  if (!choices) { choices = pickThree(player); pickT = STAGE.pickDelay; }
  if (pickT > 0) { pickT -= dt; input.clear(); return; } // 싸우면서 누르던 클릭은 버린다
  let i = [1, 2, 3].findIndex(n => input.pressed('Digit' + n) || input.pressed('Numpad' + n));
  if (input.consumeClick(0)) i = hovered();
  if (i < 0) return;
  UPGRADE[choices[i]].apply(player);
  startStage(stage + 1);
}

function drawPick() {
  ctx.fillStyle = '#000b'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  label('보스 처치!', ARENA.w / 2, 50, { size: 24, color: '#ffd166' });
  label('업그레이드를 하나 선택하세요', ARENA.w / 2, 80, { size: 12 });
  const ready = pickT <= 0, over = hovered();
  ctx.globalAlpha = ready ? 1 : 0.5;                     // 흐리면 아직 못 고른다
  choices.forEach((id, i) => {
    const u = UPGRADE[id], x = cardX(i), cx = x + CARD.w / 2, on = ready && i === over, y = CARD.y - (on ? 4 : 0);
    drawBox(x, y, CARD.w, CARD.h, on);
    drawSprite(ctx, u.icon, cx - 18, y + 14, { scale: 4 });
    label(u.name, cx, y + 68, { size: 14 });
    label(u.desc, cx, y + 90, { size: 10, color: '#c9c4d6' });
    label(preview(id, player).join(' → '), cx, y + 113, { size: 12, color: '#8ef0a0' });
    label(`[${i + 1}]`, cx, y + 142, { size: 11, color: on ? '#ffd166' : '#8a8296' });
  });
  ctx.globalAlpha = 1;
  label('카드 클릭 또는 1 · 2 · 3 키', ARENA.w / 2, 296, { size: 10, color: '#bbb' });
}

// ---- 버튼 메뉴 (시작 화면과 일시정지가 같이 쓴다) ----

const BTN = { w: 170, h: 26, gap: 8 };
const btnX = ARENA.w / 2 - BTN.w / 2, btnY = (top, i) => top + i * (BTN.h + BTN.gap);
let sel = 0;                                             // 지금 가리키는 버튼
const mouseAt = () => `${input.mouse.x},${input.mouse.y}`;
let lastMouse = mouseAt();

function openMenu() {                                    // 메뉴를 열면 늘 첫 버튼부터. 우연히 그 자리에 있던 마우스는 무시한다
  sel = 0;
  lastMouse = mouseAt();
  input.clear();                                         // 버튼을 누른 클릭으로 공격이 나가지 않게
}

// 이번 프레임에 고른 항목을 돌려준다 (없으면 undefined). 마우스, ↑↓, Enter 를 모두 받는다.
function updateMenu(items, top) {
  const over = items.findIndex((_, i) => inside(btnX, btnY(top, i), BTN.w, BTN.h));
  if (over >= 0 && mouseAt() !== lastMouse) sel = over;         // 마우스가 움직였을 때만 → 가만히 있으면 키보드로 고를 수 있다
  lastMouse = mouseAt();
  if (input.pressed('ArrowUp') || input.pressed('KeyW')) sel = (sel + items.length - 1) % items.length;
  if (input.pressed('ArrowDown') || input.pressed('KeyS')) sel = (sel + 1) % items.length;
  if (input.consumeClick(0) && over >= 0) return items[over];
  if (input.pressed('Enter')) return items[sel];
}

function drawBox(x, y, w, h, on) {
  ctx.fillStyle = on ? '#3a3148' : '#241f2e'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = on ? '#ffd166' : '#6a5f7a'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
}

function drawMenu(items, top) {
  items.forEach((it, i) => {
    drawBox(btnX, btnY(top, i), BTN.w, BTN.h, i === sel);
    label(it.name, ARENA.w / 2, btnY(top, i) + BTN.h / 2 + 1, { size: 13, color: i === sel ? '#ffd166' : '#ddd' });
  });
  label(items[sel].hint, ARENA.w / 2, btnY(top, items.length) + 8, { size: 10, color: '#c9c4d6' });   // 가리키는 버튼 설명
}

// ---- 시작 화면 ----

const TITLE_TOP = 146;
const TITLE_MENU = [
  { name: '일반 모드', hint: '쓰러지면 싸우던 보스부터 다시 도전합니다', run: () => startRun('normal') },
  { name: '하드코어', hint: '쓰러지면 첫 보스부터, 업그레이드도 초기화됩니다. 클리어 시간 기록', run: () => startRun('hard') },
  { name: '조작법', hint: '이동과 전투 방법', run: () => { help = true; } },
];
const HELP = [
  ['이동', 'WASD 또는 방향키'],
  ['공격', '마우스 왼쪽 클릭 (커서 방향)'],
  ['스킬', '마우스 오른쪽 클릭 (넓고 강한 공격)'],
  ['회피', 'Space (회피하는 동안 무적)'],
  ['일시정지', 'Esc'],
];
let help = false;                                        // 조작법 창이 열려 있는가

function updateTitle() {
  if (!help) return updateMenu(TITLE_MENU, TITLE_TOP)?.run();
  if (input.pressed('Escape') || input.pressed('Enter') || input.consumeClick(0)) { help = false; input.clear(); }
}

const titleBosses = BOSS_ORDER.map((id, i) => Object.assign(createBoss(id), { x: ARENA.w / 2 + (i - (BOSS_ORDER.length - 1) / 2) * 110, y: 312 }));

function drawTitle() {
  drawBackground(ctx, time);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  const px = 5, x = ARENA.w / 2 - SPRITES.logo.rows[0].length * px / 2, y = 46;
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [1, 2]]) {
    drawSprite(ctx, 'logoShadow', x + dx * px * 0.6, y + dy * px * 0.6, { scale: px });     // 테두리 + 아래 그림자
  }
  drawSprite(ctx, 'logo', x, y, { scale: px });
  for (const b of titleBosses) DRAW_BOSS[b.id](ctx, b, time);
  drawMenu(TITLE_MENU, TITLE_TOP);
  if (help) drawHelp();
}

function drawHelp() {
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  drawBox(130, 66, 380, 222, true);
  label('조작법', ARENA.w / 2, 92, { size: 20, color: '#ffd166' });
  HELP.forEach(([what, how], i) => {
    label(what, 225, 126 + i * 22, { size: 12, color: '#ffd166', align: 'right' });
    label(how, 245, 126 + i * 22, { size: 12, align: 'left' });
  });
  label('빨간 범위가 보이면 공격이 오기 전에 피하세요!', ARENA.w / 2, 244, { size: 11, color: '#ff9a8a' });
  label('클릭 또는 Esc 로 닫기', ARENA.w / 2, 270, { size: 10, color: '#bbb' });
}

// ---- 일시정지 ----

const PAUSE_TOP = 138;
const PAUSE_MENU = [
  { name: '계속하기', hint: 'Esc 로도 돌아갈 수 있습니다', run: () => setPaused(false) },
  { name: '처음부터 다시 시작', hint: '첫 보스부터 새로 시작합니다. 업그레이드도 초기화됩니다', run: () => startRun(mode) },
  { name: '메인 화면으로', hint: '진행 중인 도전이 종료됩니다', run: () => goTitle() },
];
let paused = false;

function setPaused(on) {
  paused = on;
  openMenu();
}

function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  label('일시정지', ARENA.w / 2, 104, { size: 26, color: '#ffd166' });
  drawMenu(PAUSE_MENU, PAUSE_TOP);
}

// ---- 보물방 엔딩 ----

const clock = s => `${Math.floor(s / 60)}분 ${(s % 60).toFixed(1)}초`;

function drawEndingScene() {
  drawEnding(ctx, endT, time);
  if (!endingReady(endT)) return;
  drawBox(ARENA.w / 2 - 115, 18, 230, 46, true);          // 금화 위에서도 글씨가 읽히게 판을 깐다
  label('던전 클리어!', ARENA.w / 2, 42, { size: 32, color: '#ffd166' });
  if (mode === 'hard') label(`하드코어 클리어 시간  ${clock(runT)}`, ARENA.w / 2, 282, { size: 14 });
  label('Enter 로 시작 화면으로 돌아가기', ARENA.w / 2, 308, { size: 11, color: '#ddd' });
}

// ---- 공격 이펙트 (그리기 전용이라 숫자는 여기 둔다) ----
// 스킬은 크게, 평타는 맞혔을 때만 작게.

const ATTACK_FX = {
  skill: { ring: true, sparksOnSwing: 18, sparkLife: 0.55, sparkSize: 4, gold: true,
           impact: 1, impactLife: 0.25, shake: 0.18, shakeMiss: 2, shakeHit: 4 },
  basic: { ring: false, sparksOnHit: 6, sparkLife: 0.25, sparkSize: 2, gold: false,
           impact: 0.55, impactLife: 0.15, shake: 0.08, shakeMiss: 0, shakeHit: 1.5 },
};

let shakeT = 0, shakePow = 0;            // 화면 흔들림: 남은 시간, 세기

function sparks(x, y, angle, arc, n, c) {
  for (let i = 0; i < n; i++) {
    const ang = angle + (Math.random() - 0.5) * arc;
    const speed = 120 + Math.random() * 180;
    world.fx.push({ kind: 'spark', x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
                    t: c.sparkLife, dur: c.sparkLife, size: c.sparkSize, gold: c.gold });
  }
}

function attackFx(s, hit) {
  const c = s.skill ? ATTACK_FX.skill : ATTACK_FX.basic;
  const a = Math.atan2(s.dir.y, s.dir.x);
  if (c.ring) world.fx.push({ kind: 'ring', x: player.x, y: player.y, r: s.range, t: 0.45, dur: 0.45 }); // 충격파 + 섬광
  if (c.sparksOnSwing) sparks(player.x, player.y, a, s.arc, c.sparksOnSwing, c);                          // 휘두른 쪽으로 불꽃
  if (hit) {
    const hx = boss.x - s.dir.x * boss.r, hy = boss.y - boss.z - s.dir.y * boss.r;   // 보스 몸에서 칼이 닿은 쪽
    world.fx.push({ kind: 'impact', x: hx, y: hy, t: c.impactLife, dur: c.impactLife, scale: c.impact });
    if (c.sparksOnHit) sparks(hx, hy, a, Math.PI * 0.8, c.sparksOnHit, c);          // 맞은 자리에서 튀는 불똥
  }
  const pow = hit ? c.shakeHit : c.shakeMiss;
  if (pow) { shakeT = c.shake; shakePow = pow; }
}

function drawAttackFx() {
  for (const f of world.fx) {
    const k = 1 - f.t / f.dur;           // 0(시작) → 1(끝)
    if (f.kind === 'ring') {
      if (k < 0.3) {                     // 처음 잠깐 금빛 섬광
        ctx.fillStyle = `rgba(255,220,120,${0.35 * (1 - k / 0.3)})`;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.8, 0, Math.PI * 2); ctx.fill();
      }
      const r = f.r * (0.3 + 0.9 * k);
      ctx.lineWidth = 1 + 5 * (1 - k);
      ctx.strokeStyle = `rgba(255,209,102,${1 - k})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1 + 2 * (1 - k);
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, r * 0.75, 0, Math.PI * 2); ctx.stroke();
    } else if (f.kind === 'spark') {
      const e = f.dur - f.t;             // 지난 시간
      ctx.globalAlpha = 1 - k * k;
      ctx.fillStyle = f.gold ? (k < 0.4 ? '#fff3c4' : '#ffb020') : (k < 0.5 ? '#ffffff' : '#c9c4d6');
      ctx.fillRect(f.x + f.vx * e * (1 - k * 0.5) - f.size / 2, f.y + f.vy * e * (1 - k * 0.5) - f.size / 2, f.size, f.size);
      ctx.globalAlpha = 1;
    } else if (f.kind === 'lob') {           // 포물선 화염구: 바닥엔 그림자, 공중엔 화염구
      const gx = f.x + (f.tx - f.x) * k, gy = f.y + (f.ty - f.y) * k, z = Math.sin(k * Math.PI) * 60;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(gx, gy, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.translate(gx, gy - z); ctx.rotate(time * 12);
      drawSprite(ctx, 'fireball', -6, -6, { scale: 3 });
      ctx.restore();
    } else if (f.kind === 'boom') {          // 폭발: 주황 고리가 퍼지고 노란 속이 꺼진다
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#ff5a1f';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + 0.5 * k), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.6 * (1 - k), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (f.kind === 'impact') {
      const s = f.scale;
      ctx.strokeStyle = `rgba(255,243,196,${1 - k})`;
      ctx.lineWidth = 1 + s;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.4;
        ctx.moveTo(f.x + Math.cos(a) * (6 + 10 * k) * s, f.y + Math.sin(a) * (6 + 10 * k) * s);
        ctx.lineTo(f.x + Math.cos(a) * (14 + 22 * k) * s, f.y + Math.sin(a) * (14 + 22 * k) * s);
      }
      ctx.stroke();
    }
  }
}

// ---- 그리기 ----

function shapePath(s, k) {
  ctx.beginPath();
  if (s.shape === 'circle') ctx.arc(s.x, s.y, s.r * k, 0, Math.PI * 2);
  else if (s.shape === 'fan') {
    const a = Math.atan2(s.dir.y, s.dir.x);
    ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, s.range * k, a - s.arc / 2, a + s.arc / 2);
    ctx.closePath();
  } else {
    const a = Math.atan2(s.dir.y, s.dir.x), w = s.w * k;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
    ctx.rect(0, -w / 2, s.len, w);
    ctx.restore();
  }
}

function drawTelegraphs() {
  for (const t of world.telegraphs) {
    const k = t.t / t.dur;
    shapePath(t, 1);
    ctx.fillStyle = 'rgba(255,40,40,0.18)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,60,60,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    shapePath(t, k);                       // 안쪽이 차오르면 곧 맞는다
    ctx.fillStyle = 'rgba(255,40,40,0.35)'; ctx.fill();
  }
  for (const f of world.fx) {
    const k = f.dur ? 1 - f.t / f.dur : 0;  // 0(시작) → 1(끝)
    if (f.kind === 'flash') {
      shapePath(f.tg, 1);
      ctx.fillStyle = `rgba(255,230,200,${f.t / 0.15 * 0.6})`; ctx.fill();
    } else if (f.kind === 'breath') {         // 불 뿜기: 직선을 따라 불길, 가운데는 노랗게
      const a = Math.atan2(f.dir.y, f.dir.x);
      ctx.save();
      ctx.translate(f.x, f.y); ctx.rotate(a);
      ctx.globalAlpha = 1 - k;
      for (let i = 0; i < f.len; i += 6) {
        const wob = Math.sin(time * 30 + i * 0.3) * 3, w = f.w * (0.6 + 0.4 * Math.min(1, i / 40));
        ctx.fillStyle = '#ff5a1f'; ctx.fillRect(i, -w / 2 + wob, 7, w);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(i, -w / 5 + wob, 7, w * 0.4);
      }
      ctx.restore();
    } else if (f.kind === 'gust') {           // 돌풍: 바람 물결 세 겹이 부채꼴을 따라 퍼져 나간다
      const a = Math.atan2(f.dir.y, f.dir.x), half = f.arc * Math.PI / 360;
      ctx.strokeStyle = '#c9fff0'; ctx.lineWidth = 3;
      for (let j = 0; j < 3; j++) {
        const r = f.range * k - j * 16;
        if (r <= 0) continue;
        ctx.globalAlpha = (1 - k) * (1 - j * 0.3);
        ctx.beginPath(); ctx.arc(f.x, f.y, r, a - half, a + half); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (f.kind === 'pillar') {         // 불기둥: 원 자리에서 위로 솟았다가 꺼짐
      const h = 60 * Math.min(1, k * 4);    // 빠르게 솟고
      ctx.globalAlpha = 1 - k;              // 흐려지며 사라진다
      ctx.fillStyle = '#ff5a1f'; ctx.fillRect(f.x - f.r * 0.6, f.y - h, f.r * 1.2, h);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(f.x - f.r * 0.3, f.y - h * 0.9, f.r * 0.6, h * 0.9);
      ctx.globalAlpha = 1;
    }
  }
}

// 화면 아래쪽에 있는 것을 나중에 그려야 앞에 있는 것처럼 보인다.
function drawActors() {
  const actors = [{ y: player.y, draw: () => drawPlayer(ctx, player, time) }];
  if (boss.hp > 0) actors.push({ y: boss.y, draw: () => {
    ctx.globalAlpha = intro > 0 ? 0.3 + 0.7 * (1 - intro / STAGE.intro) : 1;   // 준비 시간 동안 서서히 나타난다
    DRAW_BOSS[boss.id](ctx, boss, time);
    ctx.globalAlpha = 1;
  } });
  for (const h of world.hazards) if (h.kind === 'tornado') actors.push({ y: h.y, draw: () => drawTornado(ctx, h, time) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
}

// 글씨: 굵게 + 검은 테두리라 어떤 바탕 위에서도 읽힌다. y 는 글씨의 가운데.
function label(str, x, y, { size = 10, color = '#fff', align = 'center' } = {}) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 4;
  ctx.strokeStyle = '#000';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// 머리 위 HP 바: 체력 1칸 = 막대 1칸
function drawHpBar(p) {
  const seg = 4, gap = 1, h = 5, w = p.maxHp * (seg + gap) - gap;
  const x = Math.round(p.x - w / 2), y = Math.round(p.y - 27);
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  for (let i = 0; i < p.maxHp; i++) {
    ctx.fillStyle = i >= p.hp ? '#4a2030' : p.hp <= 3 ? '#ff5b5b' : '#5bd95b';
    ctx.fillRect(x + i * (seg + gap), y, seg, h);
  }
  // HP 바 왼쪽 같은 줄: 작은 칼 아이콘 + 공격력 숫자
  const atk = String(Math.round(p.atk));
  label(atk, x - 3, y + h / 2, { size: 8, align: 'right' });
  const tw = ctx.measureText(atk).width;               // label 이 정한 글꼴 그대로 잰다
  drawSprite(ctx, 'iconAtk', x - 3 - tw - 10, y + h / 2 - 4.5, { scale: 1 });
}

// 발밑 버프 아이콘: 스킬·회피 (쿨타임이면 시계 방향으로 걷히는 그림자 + 남은 초)
function drawBuffs(p) {
  const list = cooldowns(p), size = 20, gap = 3;
  let x = Math.round(p.x - (list.length * (size + gap) - gap) / 2);
  const y = Math.round(p.y + 10);
  for (const c of list) {
    ctx.fillStyle = '#000b'; ctx.fillRect(x, y, size, size);
    drawSprite(ctx, c.icon, x + 1, y + 1, { scale: 2 });
    if (c.frac > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.beginPath();
      ctx.moveTo(x + size / 2, y + size / 2);
      ctx.arc(x + size / 2, y + size / 2, size, -Math.PI / 2, -Math.PI / 2 + c.frac * Math.PI * 2);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      label(cdText(c.left), x + size / 2, y + size / 2, { size: 11 });
    }
    ctx.strokeStyle = c.frac > 0 ? '#555' : '#ffd166';   // 쓸 수 있으면 금색 테두리
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    if (c.count) label(c.count, x + size, y + size, { size: 8, align: 'right' });
    x += size + gap;
  }
}

function drawHud() {
  const bx = 160, bw = 320, by = 4, bh = 12;            // 보스 체력 바 (이름은 바 안에)
  ctx.fillStyle = '#000'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = '#4a2030'; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#d94040'; ctx.fillRect(bx, by, bw * boss.hp / boss.maxHp, bh);
  label(boss.name, ARENA.w / 2, by + bh / 2, { size: 10 });
  if (intro > 0) {                                       // 준비 시간: 어떤 보스인지 알려 주는 이름 카드
    ctx.globalAlpha = Math.min(1, intro / 0.5);          // 마지막 0.5초 동안 사라지며 전투로 넘어간다
    ctx.fillStyle = '#000a'; ctx.fillRect(0, ARENA.h / 2 - 34, ARENA.w, 56);
    label(`보스 ${stage + 1}`, ARENA.w / 2, ARENA.h / 2 - 20, { size: 11, color: '#bbb' });
    label(boss.name, ARENA.w / 2, ARENA.h / 2 + 2, { size: 26, color: '#ffd166' });
    ctx.globalAlpha = 1;
  }
  if (choices) drawPick();
  else if (player.hp <= 0) {
    ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    label('쓰러졌습니다', ARENA.w / 2, ARENA.h / 2 - 24, { size: 24 });
    label(mode === 'hard' ? '첫 보스부터 다시 시작합니다. 업그레이드도 초기화됩니다' : '싸우던 보스부터 다시 도전합니다. 업그레이드는 유지됩니다', ARENA.w / 2, ARENA.h / 2 + 4,
      { size: 12, color: mode === 'hard' ? '#ff8a7a' : '#8ef0a0' });
    label('Enter 다시 도전 · Esc 시작 화면', ARENA.w / 2, ARENA.h / 2 + 28, { size: 11, color: '#ddd' });
  } else if (boss.hp <= 0) {                             // 마지막 보스: 화면이 어두워지며 보물방으로
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, clearT / STAGE.clearDelay) ** 3})`; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  }
}

function draw() {
  if (scene === 'title') return drawTitle();
  if (scene === 'ending') return drawEndingScene();
  drawBackground(ctx, time);

  ctx.save();
  if (shakeT > 0 && !paused) ctx.translate((Math.random() - 0.5) * shakePow * 2, (Math.random() - 0.5) * shakePow * 2); // 화면 흔들림 (UI는 안 흔들림)
  for (const h of world.hazards) if (h.kind === 'fire') drawFireField(ctx, h, time);  // 바닥에 깔리는 불 장판
  drawTelegraphs();
  drawActors();
  drawAttackFx();
  for (const s of world.shots) {
    if (s.sprite) {                          // 그림이 있는 탄(던진 돌, 돌조각)은 판정 크기에 맞춰 빙글빙글 돌며 날아간다
      const rows = SPRITES[s.sprite].rows, scale = (s.r * 2) / rows[0].length;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(time * 12);
      drawSprite(ctx, s.sprite, -rows[0].length * scale / 2, -rows.length * scale / 2, { scale });
      ctx.restore();
    } else {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    }
  }
  for (const n of world.numbers) label(n.text, n.x, n.y, { size: 11, color: n.color });
  ctx.restore();
  if (player.hp > 0) { drawHpBar(player); drawBuffs(player); }
  drawHud();
  if (paused) drawPause();
}

if (query.has('boss') || query.has('mode') || (query.has('e2e') && !query.has('title'))) startRun(query.get('mode') === 'hard' ? 'hard' : 'normal');

let last = performance.now();
function frame(now) {
  // 탭을 오래 비웠다 돌아와도 한 번에 크게 움직이지 않게 dt를 0.05초로 자른다.
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
