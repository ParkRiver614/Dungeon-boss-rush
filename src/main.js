import { ARENA } from './data.js';
import { createInput, fanHit } from './engine.js';
import { createPlayer, updatePlayer } from './player.js';
import { createBoss, updateBoss } from './bosses.js';
import { createWorld, updateWorld, addNumber } from './patterns.js';
import { drawSprite, drawPlayer, drawGolem } from './sprites.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;   // 픽셀 그림이 흐려지지 않게
const input = createInput(canvas);
let time = 0;                        // 애니메이션용 시계

let player, boss, world;
function reset() {
  player = createPlayer();
  boss = createBoss('golem');
  world = createWorld(player, boss);
  input.clear();
}
reset();

function update(dt) {
  time += dt;
  if (player.hp <= 0 || boss.hp <= 0) {
    if (input.pressed('Enter')) reset();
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
    } else if (f.kind === 'rock') {
      const d = (1 - f.t / f.dur) * f.len;   // 던진 돌이 직선을 따라 날아간다
      drawSprite(ctx, 'rock', f.x + f.dir.x * d - 10, f.y + f.dir.y * d - 8);
    }
  }
}

// 화면 아래쪽에 있는 것을 나중에 그려야 앞에 있는 것처럼 보인다.
function drawActors() {
  const actors = [{ y: player.y, draw: () => drawPlayer(ctx, player, time) }];
  if (boss.hp > 0) actors.push({ y: boss.y, draw: () => drawGolem(ctx, boss, time) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
}

function drawHud() {
  ctx.fillStyle = '#000a'; ctx.fillRect(160, 4, 320, 10);
  ctx.fillStyle = '#d94040'; ctx.fillRect(160, 4, 320 * boss.hp / boss.maxHp, 10);
  ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(boss.name, ARENA.w / 2, 24);
  ctx.textAlign = 'left';
  ctx.fillText(`HP ${player.hp}/${player.maxHp}  공격력 ${Math.round(player.atk)}  회피 ${player.dashes}`, 20, ARENA.h - 4);
  if (player.hp <= 0 || boss.hp <= 0) {
    ctx.fillStyle = '#000a'; ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    ctx.font = '20px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText(player.hp <= 0 ? '쓰러졌다' : '보스 처치!', ARENA.w / 2, ARENA.h / 2);
    ctx.font = '10px monospace';
    ctx.fillText('Enter: 다시 하기', ARENA.w / 2, ARENA.h / 2 + 20);
  }
}

function draw() {
  ctx.fillStyle = '#1b1722';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.fillStyle = '#2a2433';
  ctx.fillRect(ARENA.wall, ARENA.wall, ARENA.w - ARENA.wall * 2, ARENA.h - ARENA.wall * 2);

  drawTelegraphs();
  drawActors();
  for (const s of world.shots) { ctx.fillStyle = s.color; ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2); }
  ctx.font = '10px monospace'; ctx.textAlign = 'center';
  for (const n of world.numbers) { ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y); }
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
