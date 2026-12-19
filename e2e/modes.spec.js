import { test, expect } from '@playwright/test';

const open = async (page, query) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/?e2e' + query);
  await page.waitForFunction(() => window.__game);
  return errors;
};
const scene = (page, s) => page.waitForFunction(x => window.__game.scene === x, s);

test('TC-112 시작 화면에서 Enter 를 누르면 기본값인 일반 모드로 시작한다', async ({ page }, info) => {
  const errors = await open(page, '&title');
  expect(await page.evaluate(() => window.__game.scene)).toBe('title');
  await page.waitForTimeout(200);
  await page.screenshot({ path: info.outputPath('title.png') });
  await page.keyboard.press('Enter');
  await scene(page, 'battle');
  expect(await page.evaluate(() => [window.__game.mode, window.__game.boss.name])).toEqual(['normal', '땅 골렘']);
  expect(errors).toEqual([]);
});

// 버튼 가운데의 화면 좌표 (게임 좌표 x 2). 시작 화면 버튼은 146, 일시정지 버튼은 138 부터 34 간격
const button = (top, i) => [640, (top + i * 34 + 13) * 2];

test('TC-113 하드코어 버튼을 클릭하면 하드코어로, 버튼 밖 클릭은 무시', async ({ page }) => {
  await open(page, '&title');
  await page.mouse.click(100, 660);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.scene)).toBe('title');
  await page.mouse.click(...button(146, 1));
  await scene(page, 'battle');
  expect(await page.evaluate(() => window.__game.mode)).toBe('hard');
});

test('TC-118 조작법 버튼: 조작법이 열리고 Esc 로 닫힌다. ↓ 키로도 고를 수 있다', async ({ page }, info) => {
  await open(page, '&title');
  for (const i of [1, 2]) {                              // 한 프레임에 두 번 누르면 한 번만 세므로, 바뀐 것을 보고 누른다
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(n => window.__game.sel === n, i);
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.help);
  await page.waitForTimeout(100);
  await page.screenshot({ path: info.outputPath('help.png') });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__game.help);
  expect(await page.evaluate(() => window.__game.scene)).toBe('title');
});

const fighting = async page => {                         // 업그레이드를 하나 고른 채 싸우는 중
  await open(page, '&mode=hard');
  await page.waitForFunction(() => window.__game.runT > 0.3);
  await page.evaluate(() => { const p = window.__game.player; p.atk += 5; p.invT = 999; });
};

test('TC-119 싸우다 Esc: 게임이 완전히 멈추고, 다시 Esc 로 이어진다', async ({ page }, info) => {
  await fighting(page);
  await page.waitForFunction(() => window.__game.intro <= 0);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game.paused);
  const snap = () => page.evaluate(() => { const g = window.__game; return [g.runT, g.boss.x, g.boss.y, g.boss.t, g.player.x, g.player.y]; });
  const before = await snap();
  await page.keyboard.down('d');
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('pause.png') });
  expect(await snap()).toEqual(before);
  await page.keyboard.up('d');
  await page.keyboard.press('Escape');
  await page.waitForFunction(t => !window.__game.paused && window.__game.runT > t, before[0]);
});

test('TC-120 일시정지 → 계속하기 버튼: 이어서 하고, 그 클릭으로 공격이 나가지 않는다', async ({ page }) => {
  await fighting(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game.paused);
  const t = await page.evaluate(() => window.__game.runT);
  await page.mouse.click(...button(138, 0));
  await page.waitForFunction(x => !window.__game.paused && window.__game.runT > x + 0.2, t);
  expect(await page.evaluate(() => [window.__game.player.swing, window.__game.player.atk])).toEqual([null, 15]);
});

test('TC-121 일시정지 → 처음부터 다시 시작: 같은 모드, 첫 보스, 업그레이드 초기화', async ({ page }) => {
  await fighting(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game.paused);
  await page.mouse.click(...button(138, 1));
  await page.waitForFunction(() => !window.__game.paused && window.__game.player.atk === 10);
  expect(await page.evaluate(() => [window.__game.mode, window.__game.boss.name, window.__game.scene])).toEqual(['hard', '땅 골렘', 'battle']);
});

test('TC-122 일시정지 → 메인 화면', async ({ page }) => {
  await fighting(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game.paused);
  await page.mouse.click(...button(138, 2));
  await scene(page, 'title');
  expect(await page.evaluate(() => window.__game.paused)).toBe(false);
});

test('TC-123 보스를 때려 잡은 뒤 화면 흔들림이 멈춘다', async ({ page }) => {
  await open(page, '&mode=normal');
  await page.waitForFunction(() => window.__game.intro <= 0);
  await page.evaluate(() => { const g = window.__game; g.player.invT = 999; g.boss.hp = 1; g.boss.act = null; g.boss.patternT = 99; g.boss.cd = 99; g.player.x = g.boss.x; g.player.y = g.boss.y + 45; });
  await page.mouse.move(640, 120);
  await page.waitForFunction(() => {                     // 골렘 쪽을 보고 맞을 때까지 계속 때린다
    const g = window.__game, c = document.getElementById('game');
    c.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: g.boss.x * 2, clientY: g.boss.y * 2 }));
    return g.boss.hp <= 0;
  });
  await page.waitForFunction(() => !window.__game.shaking);
});

for (const [mode, boss] of [['normal', '바람 정령'], ['hard', '땅 골렘']]) {
  test(`TC-114 ${mode}: 바람 정령에게 죽고 Enter 를 누르면 ${boss}부터, 업그레이드는 ${mode === 'hard' ? '사라진다' : '남는다'}`, async ({ page }, info) => {
    await open(page, `&mode=${mode}`);
    const base = await page.evaluate(() => window.__game.player.atk);
    await page.evaluate(() => { window.__game.boss.hp = 0; });               // 골렘을 잡고
    await page.waitForFunction(() => window.__game.pickReady);
    await page.keyboard.press('1');
    await page.waitForFunction(() => window.__game.boss.name === '바람 정령');
    const atk = await page.evaluate(() => { const p = window.__game.player; p.atk += 5; p.hp = 0; return p.atk; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: info.outputPath('dead.png') });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game.player.hp > 0);
    const s = await page.evaluate(() => { const g = window.__game; return { atk: g.player.atk, boss: g.boss.name, bossFull: g.boss.hp === g.boss.maxHp, full: g.player.hp === g.player.maxHp }; });
    expect(s).toEqual({ atk: mode === 'hard' ? base : atk, boss, bossFull: true, full: true });
  });
}

test('TC-115 죽은 뒤 Esc 를 누르면 시작 화면으로 돌아간다', async ({ page }) => {
  await open(page, '');
  await page.evaluate(() => { window.__game.player.hp = 0; });
  await page.keyboard.press('Escape');
  await scene(page, 'title');
});

test('TC-116 마지막 보스를 잡으면 보물방 엔딩이 나오고, Enter 로 시작 화면에 돌아간다', async ({ page }, info) => {
  const errors = await open(page, '&boss=fire&mode=hard');
  await page.waitForFunction(() => window.__game.runT > 0.3);
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  const t = await page.evaluate(() => window.__game.runT);
  await scene(page, 'ending');
  await page.waitForFunction(() => window.__game.endReady);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('ending.png') });
  expect(await page.evaluate(() => window.__game.runT)).toBeCloseTo(t, 0);   // 엔딩 동안 기록이 늘지 않는다
  await page.keyboard.press('Enter');
  await scene(page, 'title');
  expect(errors).toEqual([]);
});
