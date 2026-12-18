import { ARENA, BOSS_ORDER } from './data.js';
import { createInput, fanHit } from './engine.js';
import { createPlayer, updatePlayer, cooldowns } from './player.js';
import { createBoss, updateBoss } from './bosses.js';
import { createWorld, updateWorld, addNumber } from './patterns.js';
import { drawSprite, drawPlayer, drawGolem, drawWind, drawTornado } from './sprites.js';

const DRAW_BOSS = { golem: drawGolem, wind: drawWind };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;   // 픽셀 그림이 흐려지지 않게
const input = createInput(canvas);
let time = 0;                        // 애니메이션용 시계

// 테스트용: 주소에 ?boss=wind 처럼 붙이면 그 보스부터 시작한다.
const firstBoss = Math.max(0, BOSS_ORDER.indexOf(new URLSearchParams(location.search).get('boss')));

let player, boss, world, stage;
function startStage(i) {                 // i번째 보스와 싸움 시작 (플레이어 체력은 그대로)
  stage = i;
  const fresh = createPlayer();
  player.x = fresh.x; player.y = fresh.y;
  boss = createBoss(BOSS_ORDER[i]);
  world = createWorld(player, boss);
  input.clear();
}
function reset() {                       // 죽으면 처음 보스부터
  player = createPlayer();
  startStage(firstBoss);
}
reset();

// 주소 끝에 ?e2e 를 붙이면 자동 테스트(Playwright)가 게임 상태를 읽을 수 있다.
if (new URLSearchParams(location.search).has('e2e')) {
  window.__game = { get player() { return player; }, get boss() { return boss; }, get world() { return world; } };
}

function update(dt) {
  time += dt;
  if (player.hp <= 0 || boss.hp <= 0) {
    if (input.pressed('Enter')) {
      if (player.hp > 0 && stage + 1 < BOSS_ORDER.length) startStage(stage + 1);
      else reset();
    }
    return;
  }
  const swing = updatePlayer(player, input, dt);
  if (swing && !boss.untargetable && fanHit(swing, boss)) {
    boss.hp = Math.max(0, boss.hp - swing.dmg);
    boss.flash = 0.08;
    addNumber(world, boss.x, boss.y - boss.r - boss.z, swing.dmg, swing.skill ? '#ffd166' : '#ffffff');
  }
  updateBoss(boss, world, dt);
  updateWorld(world, dt);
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
    if (f.kind === 'flash') {
      shapePath(f.tg, 1);
      ctx.fillStyle = `rgba(255,230,200,${f.t / 0.15 * 0.6})`; ctx.fill();
    }
  }
}

// 화면 아래쪽에 있는 것을 나중에 그려야 앞에 있는 것처럼 보인다.
function drawActors() {
  const actors = [{ y: player.y, draw: () => drawPlayer(ctx, player, time) }];
  if (boss.hp > 0) actors.push({ y: boss.y, draw: () => DRAW_BOSS[boss.id](ctx, boss, time) });
  for (const h of world.hazards) if (h.kind === 'tornado') actors.push({ y: h.y, draw: () => drawTornado(ctx, h, time) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
}

// 머리 위 HP 바: 체력 1칸 = 막대 1칸
function drawHpBar(p) {
  const seg = 2, gap = 1, w = p.maxHp * (seg + gap) - gap;
  const x = Math.round(p.x - w / 2), y = Math.round(p.y - 21);
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
  for (let i = 0; i < p.maxHp; i++) {
    ctx.fillStyle = i >= p.hp ? '#4a2030' : p.hp <= 3 ? '#ff5b5b' : '#5bd95b';
    ctx.fillRect(x + i * (seg + gap), y, seg, 3);
  }
}

// 발밑 버프 아이콘: 쿨타임이면 시계 방향으로 걷히는 그림자 + 남은 초
function drawBuffs(p) {
  const list = cooldowns(p), size = 11, gap = 2;
  let x = Math.round(p.x - (list.length * (size + gap) - gap) / 2);
  const y = Math.round(p.y + 10);
  for (const c of list) {
    ctx.fillStyle = '#000b'; ctx.fillRect(x, y, size, size);
    drawSprite(ctx, c.icon, x + 1, y + 1, { scale: 1 });
    if (c.frac > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.beginPath();
      ctx.moveTo(x + size / 2, y + size / 2);
      ctx.arc(x + size / 2, y + size / 2, size, -Math.PI / 2, -Math.PI / 2 + c.frac * Math.PI * 2);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.font = '7px monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(c.left < 1 ? c.left.toFixed(1).slice(1) : Math.ceil(c.left), x + size / 2, y + 8);
    }
    ctx.strokeStyle = c.frac > 0 ? '#555' : '#ffd166';   // 쓸 수 있으면 금색 테두리
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    if (c.count) { ctx.font = '6px monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(c.count, x + size + 1, y + size + 1); }
    x += size + gap;
  }
}

function drawHud() {
  ctx.fillStyle = '#000a'; ctx.fillRect(160, 4, 320, 10);
  ctx.fillStyle = '#d94040'; ctx.fillRect(160, 4, 320 * boss.hp / boss.maxHp, 10);
  ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(boss.name, ARENA.w / 2, 24);
  ctx.textAlign = 'left';
  ctx.fillText(`공격력 ${Math.round(player.atk)}`, ARENA.wall + 2, 12);
  if (player.hp <= 0 || boss.hp <= 0) {
    ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    ctx.font = '20px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText(player.hp <= 0 ? '쓰러졌다' : '보스 처치!', ARENA.w / 2, ARENA.h / 2);
    ctx.font = '10px monospace';
    const next = player.hp > 0 && stage + 1 < BOSS_ORDER.length;
    ctx.fillText(next ? 'Enter: 다음 보스' : 'Enter: 처음부터', ARENA.w / 2, ARENA.h / 2 + 20);
  }
}

function draw() {
  ctx.fillStyle = '#1b1722';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.fillStyle = '#2a2433';
  ctx.fillRect(ARENA.wall, ARENA.wall, ARENA.w - ARENA.wall * 2, ARENA.h - ARENA.wall * 2);

  drawTelegraphs();
  drawActors();
  for (const s of world.shots) {
    if (s.sprite) {                          // 그림이 있는 탄(던진 돌)은 빙글빙글 돌며 날아간다
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(time * 12);
      drawSprite(ctx, s.sprite, -s.r, -s.r * 0.8, { scale: (s.r * 2) / 10 });
      ctx.restore();
    } else {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    }
  }
  ctx.font = '10px monospace'; ctx.textAlign = 'center';
  for (const n of world.numbers) { ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y); }
  if (player.hp > 0) { drawHpBar(player); drawBuffs(player); }
  drawHud();
}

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
