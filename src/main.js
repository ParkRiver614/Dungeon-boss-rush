import { ARENA } from './data.js';
import { createInput, fanHit } from './engine.js';
import { createPlayer, updatePlayer } from './player.js';
import { createBoss, updateBoss } from './bosses.js';
import { createWorld, updateWorld, addNumber } from './patterns.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

let player, boss, world;
function reset() {
  player = createPlayer();
  boss = createBoss('golem');
  world = createWorld(player, boss);
  input.clear();
}
reset();

function update(dt) {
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
      const d = (1 - f.t / f.dur) * f.len;
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(f.x + f.dir.x * d - 9, f.y + f.dir.y * d - 9, 18, 18);
    }
  }
}

function drawBoss() {
  if (boss.hp <= 0) return;
  const b = boss;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';                            // 그림자
  ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * 0.8, b.r, b.r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  const h = b.pose === 'crouch' ? b.r * 1.5 : b.r * 2;
  ctx.fillStyle = b.flash > 0 ? '#fff' : b.pose === 'stun' ? '#6d5a44' : '#8a6a44';
  ctx.fillRect(b.x - b.r, b.y + b.r - h - b.z, b.r * 2, h);
  if (b.pose === 'raise' || b.pose === 'lift') {               // 팔 들기
    ctx.fillStyle = '#a7835a';
    ctx.fillRect(b.x - 4 + b.face.x * 12, b.y - b.r - 10 - b.z, 8, 12);
  }
}

function drawPlayer() {
  const p = player;
  if (p.swing && p.swing.t > 0) {
    shapePath({ shape: 'fan', ...p.swing, x: p.x, y: p.y }, 1);
    ctx.fillStyle = p.swing.skill ? 'rgba(255,220,120,0.6)' : 'rgba(255,255,255,0.45)';
    ctx.fill();
  }
  ctx.globalAlpha = p.invT > 0 && Math.floor(p.invT * 20) % 2 ? 0.4 : 1;
  ctx.fillStyle = '#6fb3ff';
  ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  ctx.globalAlpha = 1;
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
  drawBoss();
  drawPlayer();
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
