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

test('TC-042 돌풍: 넓은 빨간 부채꼴 예고 뒤 파편 5~7개', async ({ page }, info) => {
  await open(page, '&boss=wind');
  await forcePattern(page, 0.1);
  // 고정 시간 대신 조건을 기다린다 (보스가 하던 평소 동작이 끝나야 패턴이 시작되므로)
  await page.waitForFunction(() => window.__game.world.telegraphs.some(t => t.shape === 'fan'));
  await page.screenshot({ path: info.outputPath('gust-warning.png') });
  await page.waitForFunction(() => window.__game.world.shots.some(s => s.push));
  const n = await page.evaluate(() => window.__game.world.shots.filter(s => s.push).length);
  expect(n).toBeGreaterThanOrEqual(5);
  expect(n).toBeLessThanOrEqual(7);
  await page.screenshot({ path: info.outputPath('gust-shots.png') });
});

test('TC-043 회오리: 소환되어 플레이어를 따라간다', async ({ page }, info) => {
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

test('TC-045 골렘을 잡으면 Enter 로 바람 정령에게 넘어간다', async ({ page }) => {
  await open(page, '');
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  await page.waitForTimeout(100);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('바람 정령');
});
