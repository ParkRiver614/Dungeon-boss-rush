import { test, expect } from '@playwright/test';

const open = async (page, query) => {
  await page.goto('/?e2e' + query);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.player.invT = 999; });
};
// 다음 큰 패턴을 고정한다. 바람 정령의 패턴 목록은 [돌풍, 회오리].
const forcePattern = (page, rnd) => page.evaluate(r => {
  Math.random = () => r;
  window.__game.boss.patternT = 0;
  window.__game.boss.cd = 99;              // 평소 파편은 잠시 멈춤
}, rnd);

test('TC-040 ?boss=wind 로 바람 정령부터 시작한다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await open(page, '&boss=wind');
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('바람 정령');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('TC-042 돌풍: 넓은 빨간 부채꼴 예고 뒤 바람이 휩쓸고, 안에 있으면 맞고 뒤로 밀려난다', async ({ page }, info) => {
  await open(page, '&boss=wind');
  await page.evaluate(() => { const g = window.__game; g.player.x = g.boss.x; g.player.y = g.boss.y + 160; });
  await forcePattern(page, 0.1);
  // 고정 시간 대신 조건을 기다린다 (보스가 하던 평소 동작이 끝나야 패턴이 시작되므로)
  await page.waitForFunction(() => window.__game.world.telegraphs.some(t => t.shape === 'fan'));
  const y0 = await page.evaluate(() => { const p = window.__game.player; p.invT = 0; return p.y; });   // 이제부터 맞을 수 있다
  await page.screenshot({ path: info.outputPath('gust-warning.png') });
  // 바람 물결이 보이는 그 순간의 상태를 그대로 받아 검사한다
  const hit = await (await page.waitForFunction(() => {
    const g = window.__game;
    return g.world.fx.some(f => f.kind === 'gust') && { hp: g.player.hp, maxHp: g.player.maxHp, knock: g.player.knockT > 0, shots: g.world.shots.length };
  })).jsonValue();
  expect(hit.hp).toBe(hit.maxHp - 1);
  expect(hit.knock).toBe(true);
  expect(hit.shots).toBe(0);
  await page.screenshot({ path: info.outputPath('gust-wave.png') });
  await page.waitForFunction(() => window.__game.player.knockT <= 0);
  expect(await page.evaluate(() => window.__game.player.y)).toBeGreaterThan(y0 + 40);   // 보스 반대쪽(아래)으로 밀려남
});

test('TC-041 평소 파편: 빙글빙글 도는 바람 칼날 그림으로 날아간다', async ({ page }, info) => {
  await open(page, '&boss=wind');
  await page.evaluate(() => { window.__game.boss.patternT = 999; });   // 큰 패턴은 잠시 멈춤
  // 보스 몸에서 떨어져 날아가는 중인 칼날을 찍는다 (확인한 그 순간의 위치를 받는다)
  const s = await (await page.waitForFunction(() => {
    const { boss, world } = window.__game;
    const s = world.shots.find(s => s.sprite === 'gale' && Math.hypot(s.x - boss.x, s.y - boss.y) > 40);
    return s && { x: s.x, y: s.y };
  })).jsonValue();
  await page.screenshot({ path: info.outputPath('gale.png'), clip: { x: s.x * 2 - 60, y: s.y * 2 - 60, width: 120, height: 120 } });
});

test('TC-044 회오리: 소환되어 플레이어를 따라간다', async ({ page }, info) => {
  await open(page, '&boss=wind');
  await forcePattern(page, 0.9);
  await page.waitForFunction(() => window.__game.world.hazards.length > 0);
  const h0 = await page.evaluate(() => ({ ...window.__game.world.hazards[0] }));
  expect(h0.kind).toBe('tornado');
  await page.waitForTimeout(500);
  const [h1, p] = await page.evaluate(() => [{ ...window.__game.world.hazards[0] }, { ...window.__game.player }]);
  expect(Math.hypot(p.x - h1.x, p.y - h1.y)).toBeLessThan(Math.hypot(p.x - h0.x, p.y - h0.y));
  await page.screenshot({ path: info.outputPath('tornado.png') });
});

test('TC-045 골렘을 잡고 업그레이드를 고르면 바람 정령에게 넘어간다', async ({ page }) => {
  await open(page, '');
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  await page.waitForFunction(() => window.__game.pickReady);
  await page.keyboard.press('1');               // 업그레이드를 고르면 다음 보스로
  await page.waitForFunction(() => window.__game.boss.name === '바람 정령');
});
