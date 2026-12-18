// 던전 배경: 벽돌 벽, 돌 타일 바닥(금·이끼·자갈), 벽 그림자, 어두운 가장자리, 일렁이는 횃불.
// 움직이지 않는 부분은 처음 한 번만 작은 캔버스에 그려 두고 매 프레임 붙여 쓴다.
// 전부 그리기 전용 숫자라 이 파일에 둔다.
import { ARENA } from './data.js';
import { drawSprite } from './sprites.js';

const TILE = 16;
const FLOOR = ['#2a2433', '#2c2637', '#28222f', '#2e2839', '#272130'];
const BRICK = ['#2b2433', '#2f2838', '#272030'];
const TORCHES = [                      // 벽에 건 횃불 위치 (위쪽 벽 2개, 양옆 벽 1개씩)
  { x: 80, y: 6 }, { x: 560, y: 6 },
  { x: 4, y: 180 }, { x: ARENA.w - 12, y: 180 },
];

// 자리(x, y)마다 늘 같은 값이 나오는 "무작위" 0 ~ n-1
const pick = (x, y, n) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % n;

let layer = null;

function buildLayer() {
  const c = document.createElement('canvas');
  c.width = ARENA.w;
  c.height = ARENA.h;
  const g = c.getContext('2d');
  const W = ARENA.wall;

  // 벽: 줄마다 반 칸씩 엇갈린 벽돌
  g.fillStyle = '#141019';
  g.fillRect(0, 0, ARENA.w, ARENA.h);
  for (let row = 0; row * 8 < ARENA.h; row++) {
    for (let x = row % 2 ? -8 : 0; x < ARENA.w; x += 16) {
      const y = row * 8;
      g.fillStyle = BRICK[pick(x + 32, row, BRICK.length)];
      g.fillRect(x + 1, y + 1, 15, 7);                  // 1px 줄눈을 남긴다
      g.fillStyle = '#3a3245';
      g.fillRect(x + 1, y + 1, 15, 1);                  // 벽돌 윗면 밝게
    }
  }

  // 바닥: 돌 타일 (벽 안쪽만)
  g.save();
  g.beginPath();
  g.rect(W, W, ARENA.w - W * 2, ARENA.h - W * 2);
  g.clip();
  for (let ty = 0; W + ty * TILE < ARENA.h - W; ty++) {
    for (let tx = 0; W + tx * TILE < ARENA.w - W; tx++) {
      const x = W + tx * TILE, y = W + ty * TILE;
      g.fillStyle = FLOOR[pick(tx, ty, FLOOR.length)];
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle = '#1d1824';
      g.fillRect(x, y + TILE - 1, TILE, 1);             // 줄눈
      g.fillRect(x + TILE - 1, y, 1, TILE);
      g.fillStyle = 'rgba(255,255,255,0.035)';
      g.fillRect(x, y, TILE - 1, 1);                    // 타일 윗 모서리
      const deco = pick(tx * 7 + 3, ty * 5 + 1, 14);
      if (deco === 0) {                                 // 금
        g.fillStyle = '#1a1520';
        for (let i = 0; i < 6; i++) g.fillRect(x + 3 + i, y + 4 + (i % 3) + (i >> 1), 1, 1);
      } else if (deco === 1) {                          // 이끼
        g.fillStyle = '#2f4a2c';
        g.fillRect(x + 2, y + 10, 3, 2);
        g.fillRect(x + 4, y + 9, 2, 1);
        g.fillStyle = '#3d5e37';
        g.fillRect(x + 3, y + 10, 1, 1);
      } else if (deco === 2) {                          // 자갈
        g.fillStyle = '#3b3446';
        g.fillRect(x + 9, y + 5, 2, 2);
        g.fillRect(x + 5, y + 11, 1, 1);
      }
    }
  }
  g.restore();

  // 위쪽 벽 아래 바닥에 드리운 그림자
  const sh = g.createLinearGradient(0, W, 0, W + 12);
  sh.addColorStop(0, 'rgba(0,0,0,0.5)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(W, W, ARENA.w - W * 2, 12);
  g.strokeStyle = '#0d0a12';                            // 바닥 테두리
  g.strokeRect(W - 0.5, W - 0.5, ARENA.w - W * 2 + 1, ARENA.h - W * 2 + 1);

  // 가장자리를 어둡게
  const v = g.createRadialGradient(ARENA.w / 2, ARENA.h / 2, 120, ARENA.w / 2, ARENA.h / 2, 380);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = v;
  g.fillRect(0, 0, ARENA.w, ARENA.h);
  return c;
}

function drawTorch(ctx, t, time) {
  const flicker = 0.8 + Math.sin(time * 13 + t.x) * 0.1 + Math.sin(time * 29 + t.y) * 0.1;
  const fx = t.x + 4, fy = t.y + 2;                     // 불꽃 밑동

  // 바닥을 비추는 따뜻한 빛 (더하기 합성)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 70 * flicker);
  glow.addColorStop(0, `rgba(255,150,60,${0.22 * flicker})`);
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(fx - 80, fy - 80, 160, 160);
  ctx.restore();

  drawSprite(ctx, 'torch', t.x, t.y + 2);               // 받침대
  // 불꽃: 아래는 넓고 위는 좁은 줄을 박자를 달리해 흔든다
  const flame = [['#ff5a1f', 6], ['#ff9a2e', 4], ['#ffd166', 2]];
  flame.forEach(([color, w], i) => {
    const h = 3 + Math.round(Math.sin(time * 18 + i * 2 + t.x) * 1.2);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(fx - w / 2 + Math.sin(time * 11 + i) * 0.8), fy - h - i * 2, w, h + 1);
  });
}

export function drawBackground(ctx, time) {
  layer ||= buildLayer();
  ctx.drawImage(layer, 0, 0, ARENA.w, ARENA.h);
  for (const t of TORCHES) drawTorch(ctx, t, time);
}
