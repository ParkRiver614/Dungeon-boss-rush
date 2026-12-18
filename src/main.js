import { ARENA } from './data.js';
import { createInput } from './engine.js';
import { createPlayer, updatePlayer } from './player.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const player = createPlayer();

function update(dt) {
  updatePlayer(player, input, dt);
}

function draw() {
  ctx.fillStyle = '#1b1722';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.fillStyle = '#2a2433';
  ctx.fillRect(ARENA.wall, ARENA.wall, ARENA.w - ARENA.wall * 2, ARENA.h - ARENA.wall * 2);

  const p = player;
  if (p.swing && p.swing.t > 0) {
    const a = Math.atan2(p.swing.dir.y, p.swing.dir.x);
    ctx.fillStyle = p.swing.skill ? 'rgba(255,220,120,0.6)' : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, p.swing.range, a - p.swing.arc / 2, a + p.swing.arc / 2);
    ctx.fill();
  }
  ctx.globalAlpha = p.invT > 0 && Math.floor(p.invT * 20) % 2 ? 0.4 : 1;
  ctx.fillStyle = '#6fb3ff';
  ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  ctx.globalAlpha = 1;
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
