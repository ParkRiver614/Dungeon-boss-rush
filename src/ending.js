// 엔딩: 금은보화가 가득한 방. 모험가가 걸어 들어와 두 팔을 들고 뛰며 기뻐한다.
// 그리기 전용이라 숫자는 이 파일에 둔다.
import { ARENA } from './data.js';
import { drawBackground } from './background.js';
import { SPRITES, drawSprite } from './sprites.js';

const WALK = 2;                                  // 걸어 들어오는 시간(초)
const FROM = ARENA.h - 20, TO = 235;             // 모험가 발 위치: 아래 문 → 방 가운데

// 금화 산 [x, 바닥 y, 폭(한쪽), 높이]. 뒤에서 앞으로 겹쳐 그린다. 가운데와 아래쪽 길만 비워 둔다.
const HEAPS = [
  [20, 84, 80, 66], [120, 78, 90, 58], [225, 80, 85, 70], [320, 76, 90, 60], [418, 80, 85, 72], [522, 78, 90, 56], [622, 84, 80, 68],
  [60, 120, 95, 72], [170, 112, 75, 50], [265, 106, 60, 38], [378, 106, 60, 40], [474, 112, 75, 48], [584, 120, 95, 74],
  [10, 176, 100, 84], [112, 158, 60, 42], [530, 158, 60, 44], [632, 176, 100, 82],
  [38, 226, 88, 68], [604, 226, 88, 70], [118, 214, 42, 26], [524, 214, 42, 28],
  [14, 286, 104, 84], [628, 286, 104, 82], [108, 272, 52, 34], [534, 272, 52, 32],
  [62, 338, 100, 74], [580, 338, 100, 76], [156, 330, 62, 40], [486, 330, 62, 42],
  [20, 378, 110, 72], [130, 380, 88, 54], [222, 384, 56, 34], [420, 384, 56, 34], [510, 380, 88, 52], [620, 378, 110, 74],
];
// 금화에 반쯤 파묻힌 보물 [그림, x, y(바닥), 배율]. 'sword' 는 거꾸로 박힌 검.
const LOOT = [
  ['goblet', 70, 62, 3], ['vase', 160, 62, 3], ['vase', 482, 62, 3], ['sword', 560, 60, 2.5],
  ['chest', 112, 118, 4], ['chest', 530, 118, 4], ['chest', 222, 112, 3], ['chest', 420, 112, 3],
  ['ruby', 40, 78, 3], ['emerald', 600, 76, 3], ['gem', 185, 92, 3], ['ruby', 458, 92, 3], ['emerald', 262, 92, 3], ['gem', 380, 92, 3], ['ruby', 320, 96, 3],
  ['sword', 24, 140, 3], ['vase', 66, 168, 3], ['crown', 112, 140, 3], ['goblet', 528, 138, 3], ['vase', 578, 168, 3], ['sword', 618, 138, 3],
  ['gem', 98, 172, 3], ['emerald', 548, 172, 3],
  ['chest', 62, 226, 4], ['chest', 582, 226, 4], ['ruby', 122, 210, 3], ['gem', 520, 210, 3],
  ['crown', 22, 240, 3], ['goblet', 88, 262, 3], ['emerald', 124, 268, 3], ['crown', 620, 240, 3], ['goblet', 554, 262, 3], ['ruby', 516, 268, 3],
  ['vase', 40, 312, 4], ['sword', 100, 304, 3], ['gem', 184, 326, 3], ['vase', 602, 312, 4], ['sword', 544, 304, 3], ['emerald', 456, 326, 3],
  ['chest', 132, 350, 4], ['chest', 508, 350, 4], ['ruby', 60, 346, 4], ['gem', 582, 346, 4], ['crown', 210, 358, 3], ['goblet', 430, 360, 3],
];

// 움직이지 않는 보물은 처음 한 번만 그려 두고 매 프레임 붙여 쓴다.
let layer = null;

function buildTreasure() {
  const cv = document.createElement('canvas');
  cv.width = ARENA.w; cv.height = ARENA.h;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  let s = 7;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;      // 열 때마다 같은 모양
  const px = v => Math.round(v / 2) * 2;                            // 다른 그림과 같은 2픽셀 칸에 맞춘다

  // 금화 한 닢 (2픽셀 칸 3x2): 왼쪽 위는 밝고 오른쪽 아래는 어둡다. shade 0(밝음) ~ 1(그늘)
  const coin = (x, y, shade) => {
    const [hi, mid, low] = shade < 0.35 ? ['#fff0a8', '#ffd04f', '#c98a22'] : shade < 0.7 ? ['#ffd865', '#e0a52e', '#9c6518'] : ['#d89a2c', '#b0741e', '#6e430f'];
    x = px(x); y = px(y);
    g.fillStyle = low; g.fillRect(x, y + 2, 6, 2);
    g.fillStyle = mid; g.fillRect(x, y, 6, 2);
    g.fillStyle = hi; g.fillRect(x, y, 2, 2);
  };

  // 바닥에 흩어진 금화: 가운데 길은 드물게, 가장자리로 갈수록 많이
  for (let i = 0; i < 900; i++) {
    const x = rnd() * ARENA.w, y = 90 + rnd() * 270;
    const out = Math.hypot((x - ARENA.w / 2) / 230, (y - 230) / 130);
    if (rnd() < out ** 3) coin(x, y, 0.4 + rnd() * 0.5);
  }

  [...HEAPS].sort((a, b) => a[1] - b[1]).forEach(h => heap(...h));   // 뒤(위쪽)부터 앞으로
  [...LOOT].sort((a, b) => a[2] - b[2]).forEach(l => loot(...l));

  // 금화 산: 어두운 테두리와 덩어리를 깔고, 위에서부터 금화를 얹는다. 왼쪽 위에서 빛이 온다.
  function heap(cx, base, half, high) {
    const rows = Math.round(high / 3);
    const width = k => half * (0.1 + 0.9 * Math.sin(k * Math.PI / 2) ** 1.3);
    for (const [grow, color] of [[6, '#3a2208'], [0, '#a8701e']]) {  // 테두리가 있어야 겹친 산이 구분된다
      g.fillStyle = color;
      for (let r = 0; r <= rows; r++) {
        const w = width(r / rows) + grow;
        g.fillRect(px(cx - w), px(base - high + high * r / rows) - (grow ? 4 : 0), px(w * 2), 4);
      }
    }
    for (let r = 0; r <= rows; r++) {
      const k = r / rows, w = width(k), y = base - high + high * k;
      for (let n = 0; n < w / 3.5; n++) {
        const u = rnd() * 2 - 1;                                    // -1 왼쪽 ~ 1 오른쪽
        coin(cx + u * (w - 3) - 3, y + rnd() * 2, 0.22 + (u + 0.35) * 0.45 + k * 0.18 + (rnd() - 0.5) * 0.22);
      }
    }
  }

  // 그림을 한 가지 색으로 칠한 것 (테두리용)
  function shadowOf(name) {
    const { rows } = SPRITES[name], t = document.createElement('canvas');
    t.width = rows[0].length; t.height = rows.length;
    const q = t.getContext('2d');
    drawSprite(q, name, 0, 0, { scale: 1 });
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = '#2a1606'; q.fillRect(0, 0, t.width, t.height);
    return t;
  }

  function loot(name, x, y, scale) {
    const w = SPRITES[name].rows[0].length * scale, h = SPRITES[name].rows.length * scale;
    g.save();
    g.translate(x, y);
    if (name === 'sword') { g.rotate((x % 3 - 1) * 0.3); g.scale(1, -1); g.translate(0, h); }   // 손잡이가 위로 오게 꽂는다
    const dark = shadowOf(name);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.drawImage(dark, -w / 2 + dx, -h + dy, w, h);
    drawSprite(g, name, -w / 2, -h, { scale });
    g.restore();
    for (let i = 0; i < w / 2; i++) coin(x - w / 2 - 4 + rnd() * (w + 2), y - 4 + rnd() * 4, 0.2 + rnd() * 0.5);   // 아랫부분을 금화로 덮는다
  }
  return cv;
}

// 반짝이는 자리: 보물마다 하나 + 금화 산마다 둘
const GLINTS = [...LOOT.map(([, x, y]) => [x, y - 14]), ...HEAPS.flatMap(([x, y, w, h]) => [[x - w * 0.3, y - h * 0.5], [x + w * 0.25, y - h * 0.3]])];

export const endingReady = t => t > WALK + 0.8;  // 글씨가 다 나오고 Enter 를 받을 때

export function drawEnding(ctx, t, time) {
  drawBackground(ctx, time);

  // 황금빛이 방 전체에 번진다
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(ARENA.w / 2, 150, 20, ARENA.w / 2, 150, 340);
  glow.addColorStop(0, `rgba(255,190,70,${0.3 + Math.sin(time * 2) * 0.04})`);
  glow.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.restore();

  layer ||= buildTreasure();
  ctx.drawImage(layer, 0, 0, ARENA.w, ARENA.h);

  // 보물 위에서 반짝이는 별
  GLINTS.forEach(([x, y], i) => {
    const k = (time * 0.6 + i * 0.37) % 1;
    if (k > 0.3) return;
    const r = Math.sin(k / 0.3 * Math.PI) * (4 + i % 3);
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(x - r, y - 0.5, r * 2, 1);
    ctx.fillRect(x - 0.5, y - r, 1, r * 2);
  });

  // 모험가: 걸어 들어온 뒤 제자리에서 뛴다
  const arrived = t >= WALK;
  const feet = FROM + (TO - FROM) * Math.min(1, t / WALK);
  const hop = arrived ? Math.abs(Math.sin((t - WALK) * 6)) * 14 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(ARENA.w / 2, feet, 14 - hop * 0.3, 4, 0, 0, Math.PI * 2); ctx.fill();
  const frame = arrived ? 'playerJoy' : Math.floor(time * 8) % 2 ? 'playerWalk' : 'player';
  drawSprite(ctx, frame, ARENA.w / 2 - 13.5, feet - 33 - hop, { scale: 3 });

  // 기뻐하는 동안 금화가 쏟아진다
  if (arrived) for (let i = 0; i < 26; i++) {
    const y = ((t - WALK) * (70 + (i * 13) % 50) + i * 47) % (ARENA.h + 40) - 20;
    if ((t - WALK) * 90 < y) continue;                                  // 처음엔 위에서부터 내려온다
    const w = Math.abs(Math.cos(time * 6 + i)) * 5 + 1;                 // 돌면서 떨어지는 금화
    ctx.fillStyle = i % 3 ? '#ffd166' : '#fff3c4';
    ctx.fillRect((i * 97) % (ARENA.w - 40) + 20 - w / 2, y, w, 5);
  }
}
