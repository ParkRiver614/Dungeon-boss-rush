import { test, expect } from '@playwright/test';

const open = async (page, query) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/?e2e' + query);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.player.invT = 999; });
  return errors;
};
// 다음 큰 패턴을 고정한다. 불 악마의 패턴 목록은 [불뿜기, 불바다].
// 첫 호출(패턴 고르기)만 고정하고, 원 자리 같은 나머지는 진짜 무작위로 둔다.
const forcePattern = (page, rnd) => page.evaluate(r => {
  const real = Math.random;
  let used = false;
  Math.random = () => (used ? real() : (used = true, r));
  const b = window.__game.boss;
  b.patternT = 0;
  b.cd = 99;                               // 평소 파이어볼은 잠시 멈춤
}, rnd);

test('TC-070 ?boss=fire 로 불 악마부터 시작하고, 파이어볼 5개를 쏜다', async ({ page }, info) => {
  const errors = await open(page, '&boss=fire');
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('불 악마');
  const n = await (await page.waitForFunction(() => {
    const s = window.__game.world.shots.filter(x => x.sprite === 'fireball');
    return s.length > 0 && s.length;
  })).jsonValue();
  expect(n).toBe(5);
  await page.screenshot({ path: info.outputPath('fireballs.png') });
  expect(errors).toEqual([]);
});

test('TC-071 불 뿜기: 빨간 직선 예고 뒤 불길', async ({ page }, info) => {
  await open(page, '&boss=fire');
  await forcePattern(page, 0.1);
  await page.waitForFunction(() => window.__game.world.telegraphs.some(t => t.shape === 'line' && t.dmg > 0));
  await page.screenshot({ path: info.outputPath('breath-warning.png') });
  await page.waitForFunction(() => window.__game.world.fx.some(f => f.kind === 'breath'));
  await page.screenshot({ path: info.outputPath('breath.png') });
});

test('TC-072 불바다: 빨간 원 3~4개 뒤 그 자리에 불 장판', async ({ page }, info) => {
  await open(page, '&boss=fire');
  await forcePattern(page, 0.9);
  const circles = await (await page.waitForFunction(() => {
    const c = window.__game.world.telegraphs.filter(t => t.shape === 'circle');
    return c.length > 0 && c.length;
  })).jsonValue();
  expect(circles).toBeGreaterThanOrEqual(3);
  expect(circles).toBeLessThanOrEqual(4);
  const fields = await (await page.waitForFunction(() => {
    const h = window.__game.world.hazards.filter(x => x.kind === 'fire');
    return h.length > 0 && h.length;
  })).jsonValue();
  expect(fields).toBe(circles);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('sea.png') });
});

test('TC-073 바람 정령을 잡으면 Enter 로 불 악마에게 넘어간다', async ({ page }) => {
  await open(page, '&boss=wind');
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.boss.name === '불 악마');
});
