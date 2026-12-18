export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function norm(x, y) {
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export const circleHit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r;

// 부채꼴 f {x,y,dir,range,arc(라디안)} 이 원 c 에 닿았는지
export function fanHit(f, c) {
  const dx = c.x - f.x, dy = c.y - f.y, dist = Math.hypot(dx, dy);
  if (dist > f.range + c.r) return false;
  if (dist <= c.r) return true;
  const angle = Math.acos(clamp((dx * f.dir.x + dy * f.dir.y) / dist, -1, 1));
  return angle <= f.arc / 2 + Math.asin(c.r / dist);
}

// 직선 l {x,y,dir,len,w} (시작점에서 dir 방향으로 길이 len, 폭 w) 이 원 c 에 닿았는지
export function lineHit(l, c) {
  const dx = c.x - l.x, dy = c.y - l.y;
  const along = dx * l.dir.x + dy * l.dir.y;
  const side = Math.abs(dx * l.dir.y - dy * l.dir.x);
  return along >= -c.r && along <= l.len + c.r && side <= l.w / 2 + c.r;
}

export const dirTo = (from, to) => norm(to.x - from.x, to.y - from.y);

// 캔버스가 CSS로 늘어나 있어도 마우스 위치를 게임 좌표로 바꾼다.
export function toCanvas(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (clientX - r.left) * canvas.width / r.width,
    y: (clientY - r.top) * canvas.height / r.height,
  };
}

export function createInput(canvas) {
  const keys = new Set(), justDown = new Set(), clicks = new Set();
  const mouse = { x: canvas.width / 2, y: canvas.height / 2 };

  addEventListener('keydown', e => {
    if (!keys.has(e.code)) justDown.add(e.code);
    keys.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // 창 밖으로 포커스가 나가면 keyup을 못 받으니 눌린 키를 전부 놓는다.
  addEventListener('blur', () => { keys.clear(); justDown.clear(); clicks.clear(); });

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousemove', e => Object.assign(mouse, toCanvas(canvas, e.clientX, e.clientY)));
  canvas.addEventListener('mousedown', e => {
    Object.assign(mouse, toCanvas(canvas, e.clientX, e.clientY));
    clicks.add(e.button);
  });

  return {
    keys, mouse,
    pressed: code => justDown.delete(code),    // 이번에 새로 눌렸으면 true (한 번만)
    consumeClick: btn => clicks.delete(btn),   // 클릭이 있었으면 true (한 번만)
    clear() { justDown.clear(); clicks.clear(); },
  };
}
