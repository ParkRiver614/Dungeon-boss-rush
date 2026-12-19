// 픽셀 그림. 글자 하나 = 픽셀 하나, '.' = 투명.
// 남의 그림을 쓰지 않고 여기 글자 지도로 직접 그린다. 처음 쓸 때 한 번만 작은 캔버스로 만들어 둔다.
export const PX = 2; // 그림 1칸 = 게임 화면 2픽셀

const P_PLAYER = {
  h: '#6b3f22', s: '#f2c69b', e: '#1a1a2a', b: '#3f6fd8', y: '#c9a03a', p: '#2c2c44', d: '#5a3a22',
};
const P_SWORD = { w: '#cfd6e6', W: '#ffffff', g: '#c9a03a', n: '#5a3a22' };
const P_WIND = { o: '#1d6b66', l: '#d8fff4', c: '#7fe0c8', e: '#0e2a3a', w: '#4fb8a8' };
const P_ROCK ={ k: '#2b2118', r: '#7a5c3c', l: '#a88456', m: '#5d8a3c', e: '#ffcf4a' };

const golemTop = [
  '......kkkkkkkk......',
  '.....krrrrrrrrk.....',
  '....krlllllllrrk....',
  '....krlmmllllrrk....',
  '....krreerreerrk....',
  '....krrrrrrrrrrk....',
  '..kkkkrrrrrrrrkkkk..',
  '.krrrrrrrrrrrrrrrrk.',
  'krllllrrrrrrrrlllrrk',
  'krlmmlrrrkrrrrlllrrk',
  'krrrrrrrkrrrrrrrrrrk',
  'krrrrrrrrkrrrrmmrrrk',
  '.krrrrrrrrrrrrrrrrk.',
  '..kkrrrrrrrrrrrrkk..',
  '...krrrrkkkkrrrrk...',
];
const playerTop = [
  '..hhhhh..',
  '.hhhhhhh.',
  '.hhssese.',
  '.hsssss..',
  '..bbbbb..',
  '.bbbbbbb.',
  'sbbbbbbbs',
  'sbyyyyybs',
  '.bbbbbbb.',
];

// 제목 "던전 보스러쉬": 글자마다 12x12 로 직접 그린 픽셀 글꼴
const GLYPH = {
  던: [
    '######....##', '######....##', '##........##', '##.....#####',
    '##.....#####', '######....##', '######....##', '............',
    '##..........', '##..........', '############', '############',
  ],
  전: [
    '#######...##', '#######...##', '..###.....##', '..####.#####',
    '.##.##.#####', '##...##...##', '##...##...##', '............',
    '##..........', '##..........', '############', '############',
  ],
  보: [
    '.##......##.', '.##......##.', '.##########.', '.##########.',
    '.##......##.', '.##########.', '.##########.', '.....##.....',
    '.....##.....', '.....##.....', '############', '############',
  ],
  스: [
    '.....##.....', '.....##.....', '....####....', '....####....',
    '...##..##...', '..##....##..', '.##......##.', '##........##',
    '............', '............', '############', '############',
  ],
  러: [
    '#######...##', '#######...##', '.....##...##', '.....##...##',
    '#######.####', '#######.####', '##........##', '##........##',
    '#######...##', '#######...##', '..........##', '..........##',
  ],
  쉬: [
    '...##.....##', '...##.....##', '..####....##', '.##..##...##',
    '##....##..##', '##....##..##', '..........##', '########..##',
    '########..##', '...##.....##', '...##.....##', '...##.....##',
  ],
};
// 글자들을 옆으로 이어 붙인다 (글자 사이 2칸, 띄어쓰기 6칸). 위는 밝게, 아래로 갈수록 진한 금색.
const logo = Array.from({ length: 12 }, (_, y) =>
  ['던전', '보스러쉬'].map(word => [...word].map(ch => GLYPH[ch][y]).join('..')).join('......')
    .replaceAll('#', y < 4 ? 'Y' : y < 8 ? 'y' : 'o'));

export const SPRITES = {
  logo:       { pal: { Y: '#fff0b0', y: '#ffd166', o: '#e0952e' }, rows: logo },
  logoShadow: { pal: { Y: '#2a0d0d', y: '#2a0d0d', o: '#2a0d0d' }, rows: logo },
  // 모험가 (오른쪽을 봄, 왼쪽은 뒤집어서 그림)
  player:     { pal: P_PLAYER, rows: [...playerTop, '.pp...pp.', '.dd...dd.'] },
  playerWalk: { pal: P_PLAYER, rows: [...playerTop, '..pp.pp..', '..dd.dd..'] },
  playerJoy: {                               // 엔딩: 두 팔을 번쩍
    pal: P_PLAYER,
    rows: ['s.hhhhh.s', 'shhhhhhhs', 'bhhsseseb', 'bhsssss.b', '.bbbbbbb.', '..bbbbb..', '..bbbbb..', '..yyyyy..', '.bbbbbbb.', '.pp...pp.', '.dd...dd.'],
  },
  sword: { pal: P_SWORD, rows: ['.w.', 'wWw', 'wWw', 'wWw', 'wWw', 'wWw', 'wWw', 'ggg', '.n.', '.n.'] },

  // 땅 골렘: 몸통 + 따로 움직이는 팔 + 던지는 돌
  golem:     { pal: P_ROCK, rows: [...golemTop, '...krrrk....krrrk...', '...krlrk....krlrk...', '...kkkkk....kkkkk...'] },
  golemWalk: { pal: P_ROCK, rows: [...golemTop, '...krrrk....krrrk...', '...kkkkk....krlrk...', '............kkkkk...'] },
  golemArm: { pal: P_ROCK, rows: ['.kkk.', 'krrrk', 'krlrk', 'krrrk', 'krrrk', 'kllrk', 'klllk', '.kkk.'] },
  // 강하 착지 파편: 어두운 바닥 위에서 보이도록 밝은 모래색 돌조각
  shard: {
    pal: { k: '#6b4a26', l: '#e0bb84', L: '#fff0c8', r: '#b88c55' },
    rows: ['..LLl.', '.LLlll', 'LLllll', 'llllrk', '.lllrk', '..rkk.'],   // 왼쪽 위 밝게, 오른쪽 아래만 그림자
  },
  rock: {
    pal: P_ROCK,
    rows: ['..kkkkkk..', '.krrllrrk.', 'krrllllrrk', 'krrrrrrrrk', 'krkrrrrrrk', 'krrrrrkrrk', '.krrrrrrk.', '..kkkkkk..'],
  },

  // 바람 정령: 왼쪽 절반만 적고 좌우로 뒤집어 붙인다 (좌우 대칭)
  wind: {
    pal: P_WIND,
    rows: [
      '....oooo', '...ollll', '..ollccc', '.olccccc', '.olceecc', '.olceecc', '.olccccc', '..olcccc',
      '..olcccc', '...olccc', '...owwcc', '....owwc', '....owww', '.....oww', '......ow', '.......o',
    ].map(half => half + [...half].reverse().join('')),
  },
  windArm: { pal: P_WIND, rows: ['.oo.', 'olco', 'occo', 'occo', '.oo.', '.o..'] },

  // 불 악마: 왼쪽 절반만 적고 좌우로 뒤집어 붙인다
  fire: {
    pal: { k: '#2a0d0d', r: '#b3261e', d: '#7a1712', o: '#ff8a2a', y: '#ffe14a', h: '#e8d8b0', b: '#d9542b' },
    rows: [
      '...h.....', '...hh....', '....hkkkk', '...krrrrr', '..krrrrrr', '..krryyrr', '..krrrrrr', '..krrkkoo',
      '...krrrrr', '.kkkrrrrr', 'krrrrrbbb', 'krrdrrbbb', 'krkdrrbbb', 'kk.krrbbb', '...krrrrr', '...krrdkk',
      '...krrk..', '...kkkk..',
    ].map(half => half + [...half].reverse().join('')),
  },
  // 바람 정령 파편: 네 날개 바람 칼날 (날아가며 돈다)
  gale: {
    pal: { W: '#ffffff', w: '#e6fff7', m: '#9fe8c8', g: '#4fb896' },
    rows: ['...mg...', '...mg...', '...w....', 'gg.WWwmm', 'mmwWW.gg', '....w...', '...gm...', '...gm...'],
  },
  fireball: { pal: { o: '#ff5a1f', y: '#ffe14a' }, rows: ['.oo.', 'oyyo', 'oyyo', '.oo.'] },

  // 벽에 건 횃불 받침대
  torch: { pal: { k: '#1c1a20', i: '#4a4452', w: '#6b4426' }, rows: ['kiik', '.ww.', '.ww.', '.kk.'] },

  // 보물방
  crown: {
    pal: { y: '#e0a52e', Y: '#ffe07a', o: '#a86f1c', r: '#e0405a', c: '#3fa8e0' },
    rows: ['y...Y...y', 'yy.yYy.yy', 'yYyyYyyYo', 'yYYyYyyyo', 'yrYycyyro', 'ooooooooo'],
  },
  goblet: {
    pal: { y: '#e0a52e', Y: '#ffe07a', o: '#a86f1c', r: '#e0405a' },
    rows: ['yyyyyyy', 'yYyyyyo', 'yYyryyo', '.yYyyo.', '..yyo..', '...y...', '..yyo..', '.yyyyo.'],
  },
  vase: {
    pal: { b: '#3f5fb8', B: '#8fb0ff', d: '#263a78', y: '#ffd166' },
    rows: ['..yyyy..', '...bb...', '..bBbd..', '.bBbbbd.', 'bBbbbbbd', 'yyyyyyyy', 'bBbbbbbd', '.bBbbbd.', '..bbbd..', '..yyyy..'],
  },
  chest: {
    pal: { k: '#2b1a10', n: '#8a5228', g: '#d9b24a', d: '#3a2416', y: '#e0a52e', Y: '#ffe07a' },
    rows: ['.kkkkkkkkkkkk.', 'knnnnnggnnnnnk', 'knnnnnggnnnnnk', 'kkkkkkkkkkkkkk', 'kdyYyyYyyYyydk', 'kyYyyYyyYyyYyk', 'kggggggggggggk', 'knnnnnggnnnnnk', 'knnnnnkknnnnnk', 'knnnnnggnnnnnk', 'kkkkkkkkkkkkkk'],
  },
  gem:  { pal: { c: '#3fa8e0', C: '#b8ecff', d: '#23689a' }, rows: ['.CCc.', 'CCccd', 'ccccd', '.ccd.', '..d..'] },
  ruby: { pal: { c: '#d83a5a', C: '#ffb0c0', d: '#8a1f38' }, rows: ['.CCc.', 'CCccd', 'ccccd', '.ccd.', '..d..'] },
  emerald: { pal: { c: '#35b870', C: '#b0ffd0', d: '#1c7042' }, rows: ['.CCc.', 'CCccd', 'ccccd', '.ccd.', '..d..'] },

  // 버프 아이콘 (9x9)
  iconAtk: {
    pal: { w: '#cfd6e6', W: '#ffffff', g: '#c9a03a', n: '#6b4426' },
    rows: ['.......wW', '......wWw', '.....wWw.', '....wWw..', 'g..wWw...', '.gwWw....', '..gg.....', '.n.g.....', 'n........'],
  },
  iconSkill: {
    pal: { y: '#c98a1a', Y: '#ffd166', W: '#ffffff' },
    rows: ['....y....', '...yYy...', 'y..yYy..y', '.yyYYYyy.', 'yYYYWYYYy', '.yyYYYyy.', 'y..yYy..y', '...yYy...', '....y....'],
  },
  iconDash: {
    pal: { c: '#3fb6d8', C: '#9ff0ff' },
    rows: ['.........', 'cc..cc...', '.cc..cc..', '..cc..cc.', '...CC..CC', '..cc..cc.', '.cc..cc..', 'cc..cc...', '.........'],
  },
  // 업그레이드 카드 아이콘
  iconMaxHp: {                               // 하트 + 더하기
    pal: { r: '#e0405a', R: '#ff8a9a', W: '#ffffff' },
    rows: ['.rr...rr.', 'rRRr.rrrr', 'rRrrWrrrr', 'rrrrWrrrr', 'rrWWWWWrr', '.rrrWrrr.', '..rrWrr..', '...rrr...', '....r....'],
  },
  iconHeal: {                                // 빨간 물약
    pal: { n: '#8a5a34', g: '#b9c4d6', r: '#e0405a', R: '#ff8a9a' },
    rows: ['...nnn...', '...g.g...', '...g.g...', '..g...g..', '.grrrrrg.', '.grRrrrg.', '.grRrrrg.', '.grrrrrg.', '..ggggg..'],
  },
  iconClock: {                               // 시계
    pal: { y: '#c98a1a', w: '#f4ecd8', k: '#2a2430' },
    rows: ['..yyyyy..', '.ywwwwwy.', 'ywwwkwwwy', 'ywwwkwwwy', 'ywwwkkkwy', 'ywwwwwwwy', 'ywwwwwwwy', '.ywwwwwy.', '..yyyyy..'],
  },
  iconSpeed: {                               // 장화 + 바람 줄
    pal: { n: '#9a5f32', N: '#c98a4f', k: '#3a2416', c: '#9ff0ff' },
    rows: ['....nnnn.', 'cc..nNnn.', '....nNnn.', 'ccc.nNnn.', '....nNnn.', 'cc..nNnnn', '...nnNnnn', '...nnnnnn', '...kkkkkk'],
  },
  iconShield: {                              // 방패
    pal: { b: '#3a6ea8', B: '#7fb8ee', W: '#ffffff' },
    rows: ['bbbbbbbbb', 'bBBBWbbbb', 'bBBBWbbbb', 'bBBBWbbbb', 'bWWWWWWWb', 'bBBBWbbbb', '.bBBWbbb.', '..bBWbb..', '...bbb...'],
  },
};

const cache = new Map();
function build(name, white) {
  const key = white ? name + '#white' : name;
  if (!cache.has(key)) {
    const { rows, pal } = SPRITES[name];
    const c = document.createElement('canvas');
    c.width = rows[0].length;
    c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      g.fillStyle = white ? '#ffffff' : pal[ch];   // white = 맞았을 때 번쩍이는 하얀 실루엣
      g.fillRect(x, y, 1, 1);
    }));
    cache.set(key, c);
  }
  return cache.get(key);
}

// (x,y) = 그림의 왼쪽 위. sx/sy 로 납작하게(웅크리기) 그릴 수 있다.
export function drawSprite(ctx, name, x, y, { scale = PX, flip = false, white = false, sx = 1, sy = 1 } = {}) {
  const img = build(name, white);
  const w = img.width * scale * sx, h = img.height * scale * sy;
  ctx.save();
  ctx.translate(x, y);
  if (flip) { ctx.scale(-1, 1); ctx.translate(-w, 0); }
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

// ---------------- 플레이어 ----------------

// 칼: 평소엔 마우스 쪽 옆에 들고 있고, 공격하면 부채꼴을 따라 휘두른다.
function drawSword(ctx, p) {
  const s = p.swing;
  let ang = Math.atan2(p.face.y, p.face.x) - 1.1, big = 1;
  if (s && s.t > 0) {
    const k = 1 - s.t / s.dur, ease = 1 - (1 - k) ** 2;
    ang = Math.atan2(s.dir.y, s.dir.x) - s.arc / 2 + s.arc * ease;
    if (s.skill) big = 1.5;
  }
  ctx.save();
  ctx.translate(p.x + Math.cos(ang) * 4, p.y - 3 + Math.sin(ang) * 4);
  ctx.rotate(ang + Math.PI / 2);              // 그림의 칼끝은 위쪽 → 휘두르는 방향으로 돌린다
  drawSprite(ctx, 'sword', -1.5 * PX * big, -10 * PX * big, { scale: PX * big });
  ctx.restore();
}

// 휘두른 자국: 칼이 지나간 만큼만 부채꼴을 채운다.
function drawSlash(ctx, p) {
  const s = p.swing;
  if (!s || s.t <= 0) return;
  const k = 1 - s.t / s.dur, ease = 1 - (1 - k) ** 2;
  const a0 = Math.atan2(s.dir.y, s.dir.x) - s.arc / 2;
  ctx.fillStyle = s.skill ? `rgba(255,209,102,${0.6 * (1 - k * 0.5)})` : `rgba(255,255,255,${0.4 * (1 - k * 0.5)})`;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.arc(p.x, p.y, s.range, a0, a0 + s.arc * ease);
  ctx.closePath();
  ctx.fill();
}

export function drawPlayer(ctx, p, time) {
  const flip = p.face.x < 0;
  const frame = p.moving && Math.floor(time * 8) % 2 ? 'playerWalk' : 'player';
  const x = p.x - 9, y = p.y + p.r - 22;
  const swordBehind = p.face.y < -0.3;       // 위를 보면 칼이 몸 뒤에

  if (p.dashT > 0) {                         // 대시 잔상
    for (const k of [2, 1]) {
      ctx.globalAlpha = 0.15 * k;
      drawSprite(ctx, frame, x - p.dashDir.x * 8 * k, y - p.dashDir.y * 8 * k, { flip });
    }
  }
  if (p.dashInvT > 0) {                      // 대시 무적: 하얀 테두리 + 하늘빛. 사라지면 다시 맞는다
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(120,220,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, 15, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawSprite(ctx, frame, x + dx * 1.5, y + dy * 1.5, { flip, white: true });
  }
  ctx.globalAlpha = p.invT > 0 && p.dashInvT <= 0 && Math.floor(p.invT * 20) % 2 ? 0.4 : 1; // 맞은 뒤 깜빡임
  drawSlash(ctx, p);
  if (swordBehind) drawSword(ctx, p);
  drawSprite(ctx, frame, x, y, { flip });
  if (!swordBehind) drawSword(ctx, p);
  ctx.globalAlpha = 1;
}

// ---------------- 땅 골렘 ----------------

export function drawGolem(ctx, b, time) {
  const white = b.flash > 0;
  const crouch = b.pose === 'crouch';
  const sx = crouch ? 1.1 : 1, sy = crouch ? 0.8 : 1;
  const W = 40 * sx, H = 36 * sy;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';        // 그림자 (점프하면 작아짐)
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 11, 18 * (1 - b.z / 120), 6 * (1 - b.z / 120), 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = b.pose === 'idle' && !b.moving ? Math.floor(time * 2) % 2 : 0;
  const step = b.moving ? Math.floor(time * 4) % 2 : 0;
  const top = b.y + 12 - H - b.z + bob;
  drawSprite(ctx, step ? 'golemWalk' : 'golem', b.x - W / 2, top, { sx, sy, white });

  // 팔: 어깨 위치에서 자세에 따라 옮긴다. 주먹은 바라보는 쪽 팔로.
  const f = b.face, punchRight = f.x >= 0;
  const swing = b.moving ? (step ? 2 : -2) : 0;
  let L = { x: 0, y: swing }, R = { x: 0, y: -swing };
  const punchArm = { x: f.x * 9, y: f.y * 9 - 2 };
  if (b.pose === 'raise') punchRight ? (R = { x: -f.x * 2, y: -14 }) : (L = { x: -f.x * 2, y: -14 });
  if (b.pose === 'punch') punchRight ? (R = punchArm) : (L = punchArm);
  if (b.pose === 'lift' || b.pose === 'jump') L = R = { x: 0, y: -16 };
  if (b.pose === 'throw') L = R = { x: f.x * 5, y: 4 + f.y * 6 };
  if (crouch) L = R = { x: 0, y: 4 };
  const shoulderY = top + 12 * sy;
  drawSprite(ctx, 'golemArm', b.x - 25 + L.x, shoulderY + L.y, { white });
  drawSprite(ctx, 'golemArm', b.x + 15 + R.x, shoulderY + R.y, { white });

  if (b.pose === 'lift') drawSprite(ctx, 'rock', b.x - 10, top - 18, { white });

  if (b.pose === 'stun') {                   // 머리 위 별 3개가 빙빙
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.09;
      ctx.fillRect(b.x + Math.cos(a) * 12 - 1, top - 6 + Math.sin(a) * 4 - 1, 3, 3);
    }
  }
}

// ---------------- 바람 정령 ----------------

export function drawWind(ctx, b, time) {
  const white = b.flash > 0;
  const float = Math.sin(time * 3) * 3;      // 둥둥 떠 있다

  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 12, 11 - float * 0.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const top = Math.round(b.y - 22 + float);
  drawSprite(ctx, 'wind', b.x - 16, top, { white });

  // 팔(바람 갈래): 자세에 따라 옮긴다
  const f = b.face, wave = Math.sin(time * 3 + 1) * 2;
  let L = { x: 0, y: wave }, R = { x: 0, y: -wave };
  if (b.pose === 'charge') R = { x: f.x * 6, y: f.y * 6 };         // 한 손을 앞으로, 바람을 모은다
  if (b.pose === 'raise') R = { x: 2, y: -12 };                     // 돌풍: 한 팔을 든다
  if (b.pose === 'push') L = R = { x: f.x * 8, y: f.y * 8 };       // 회오리: 두 팔을 앞으로
  const shoulderY = top + 10;
  drawSprite(ctx, 'windArm', b.x - 21 + L.x, shoulderY + L.y, { white });
  drawSprite(ctx, 'windArm', b.x + 13 + R.x, shoulderY + R.y, { white });

  if (b.pose === 'charge' || b.pose === 'raise') {                  // 손에 모이는 바람 구슬
    const pulse = 3 + Math.sin(time * 20);
    ctx.fillStyle = 'rgba(216,255,244,0.85)';
    ctx.beginPath();
    ctx.arc(b.x + 17 + R.x, shoulderY + R.y + 10, pulse, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 회오리: 아래는 좁고 위는 넓은 줄을 쌓고, 줄마다 다른 박자로 흔든다.
export function drawTornado(ctx, h, time) {
  ctx.globalAlpha = Math.min(1, h.life / 0.5, (h.maxLife - h.life) / 0.3); // 생길 때·사라질 때 흐리게
  const base = h.y + h.r * 0.6;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(h.x, base, h.r, h.r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 10; i++) {
    const w = 6 + i * 2.4;
    const x = h.x + Math.sin(time * 10 + i * 0.8) * (1 + i * 0.5);
    ctx.fillStyle = i % 2 ? '#d8fff4' : '#7fe0c8';
    ctx.fillRect(Math.round(x - w / 2), Math.round(base - 3 - i * 3), Math.round(w), 3);
  }
  ctx.globalAlpha = 1;
}
// ---------------- 불 악마 ----------------

export function drawFire(ctx, b, time) {
  const white = b.flash > 0;
  const inhale = b.pose === 'inhale', slam = b.pose === 'slam';
  const sx = slam ? 1.1 : inhale ? 1.06 : 1, sy = slam ? 0.85 : inhale ? 1.06 : 1;
  const W = 36 * sx, H = 36 * sy;
  const step = b.moving ? Math.floor(time * 4) % 2 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 12, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const top = b.y + 13 - H - step;
  drawSprite(ctx, 'fire', b.x - W / 2, top, { sx, sy, white });

  // 머리 위 불꽃 (늘 일렁인다)
  [['#ff5a1f', 8], ['#ff9a2e', 5], ['#ffd166', 2]].forEach(([c, w], i) => {
    ctx.fillStyle = c;
    const h = 4 + Math.round(Math.sin(time * 16 + i * 2) * 1.5);
    ctx.fillRect(Math.round(b.x - w / 2 + Math.sin(time * 9 + i) * 1), top - h - i * 2 + 4, w, h);
  });

  const pulse = 3 + Math.sin(time * 20);
  if (b.pose === 'charge') {                 // 손에 불꽃이 모인다 (바라보는 쪽 손)
    const hx = b.x + (b.face.x >= 0 ? 16 : -16), hy = top + 24 * sy;
    ctx.fillStyle = 'rgba(255,138,42,0.9)';
    ctx.beginPath(); ctx.arc(hx, hy, pulse + 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,74,0.95)';
    ctx.beginPath(); ctx.arc(hx, hy, pulse - 1, 0, Math.PI * 2); ctx.fill();
  }
  if (inhale || b.pose === 'breath') {       // 입이 빛난다
    ctx.fillStyle = `rgba(255,225,74,${inhale ? 0.5 + 0.4 * Math.sin(time * 25) : 1})`;
    ctx.fillRect(b.x - 4, top + 14 * sy, 8, 3);
  }
}

// 불 장판: 어두운 빨간 바닥(= 맞는 범위) + 일렁이는 불꽃 혀들. 생길 때·꺼질 때 흐리게.
export function drawFireField(ctx, h, time) {
  const a = Math.min(1, h.life / 0.25, (h.maxLife - h.life) / 0.1);   // 흐려지는 동안에도 아프므로 짧게
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(120,20,10,0.55)';
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();    // 판정과 똑같은 원 (patterns.js 의 touches)
  ctx.strokeStyle = 'rgba(255,110,40,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r - 0.75, 0, Math.PI * 2); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, h.r);
  glow.addColorStop(0, 'rgba(255,120,30,0.35)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 12; i++) {              // 불꽃 혀: 자리는 고정, 높이만 박자 다르게
    const ang = i * 2.4, rr = h.r * (0.2 + (i % 3) * 0.25);
    const fx = h.x + Math.cos(ang) * rr, fy = h.y + 4 + Math.sin(ang) * rr;
    const fh = 5 + Math.round((Math.sin(time * 12 + i * 1.7) + 1) * 3);
    ctx.fillStyle = '#ff5a1f'; ctx.fillRect(Math.round(fx - 2), Math.round(fy - fh), 4, fh);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(Math.round(fx - 1), Math.round(fy - fh + 2), 2, fh - 3);
  }
  ctx.restore();
}