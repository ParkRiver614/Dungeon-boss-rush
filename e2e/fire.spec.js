import { test, expect } from '@playwright/test';
import { BOSSES } from '../src/data.js';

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

test('TC-070 ?boss=fire 로 시작, 평소 공격은 포물선 화염구 → 직선 연발 번갈아', async ({ page }, info) => {
  const errors = await open(page, '&boss=fire');
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('불 악마');
  await page.evaluate(() => { window.__game.boss.patternT = 999; });   // 큰 패턴은 잠시 멈춤
  // 1) 화염구: 날아가는 그림 + 떨어질 자리 빨간 원
  await page.waitForFunction(() => window.__game.world.fx.some(f => f.kind === 'lob'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('lob.png') });
  // 2) 다음 평소 공격은 연발: 파이어볼 count 발
  const n = await (await page.waitForFunction(count => {
    const s = window.__game.world.shots.filter(x => x.sprite === 'fireball');
    return s.length === count && s.length;
  }, BOSSES.fire.burst.count, { timeout: 8000 })).jsonValue();
  expect(n).toBe(BOSSES.fire.burst.count);
  await page.screenshot({ path: info.outputPath('burst.png') });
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

test('TC-072 불바다: 빨간 원 여러 개 뒤 그 자리에 불 장판', async ({ page }, info) => {
  await open(page, '&boss=fire');
  await forcePattern(page, 0.9);
  // 평소 공격(화염구)의 원도 빨간 원이라, 불바다 원(반지름 sea.r)만 센다
  const circles = await (await page.waitForFunction(r => {
    const c = window.__game.world.telegraphs.filter(t => t.shape === 'circle' && t.r === r);
    return c.length > 0 && c.length;
  }, BOSSES.fire.sea.r)).jsonValue();
  expect(circles).toBeGreaterThanOrEqual(BOSSES.fire.sea.min);
  expect(circles).toBeLessThanOrEqual(BOSSES.fire.sea.max);
  const fields = await (await page.waitForFunction(() => {
    const h = window.__game.world.hazards.filter(x => x.kind === 'fire');
    return h.length > 0 && h.length;
  })).jsonValue();
  expect(fields).toBe(circles);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('sea.png') });
});

test('TC-073 바람 정령을 잡고 업그레이드를 고르면 불 악마에게 넘어간다', async ({ page }) => {
  await open(page, '&boss=wind');
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  await page.waitForFunction(() => window.__game.pickReady);
  await page.keyboard.press('1');               // 업그레이드를 고르면 다음 보스로
  await page.waitForFunction(() => window.__game.boss.name === '불 악마');
});
