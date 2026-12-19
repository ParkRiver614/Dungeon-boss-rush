import { test, expect } from '@playwright/test';
import { STAGE } from '../src/data.js';

const state = page => page.evaluate(() => {
  const g = window.__game;
  return { intro: g.intro, name: g.boss.name, x: g.boss.x, y: g.boss.y, hp: g.boss.hp, acting: !!g.boss.act, tele: g.world.telegraphs.length };
});

test('TC-084 스테이지 시작 후 준비 시간 동안 보스는 움직이지도 공격하지도 않고, 맞지도 않는다', async ({ page }) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  const s0 = await state(page);
  expect(s0.intro).toBeGreaterThan(STAGE.intro - 0.5);

  // 준비 시간에 보스 바로 옆에서 때려 본다
  await page.evaluate(() => { const g = window.__game; g.player.x = g.boss.x; g.player.y = g.boss.y + 40; });
  await page.locator('#game').click({ button: 'left', position: { x: 640, y: 100 } });
  await page.waitForFunction(() => window.__game.player.swing);
  const s1 = await state(page);
  expect(s1.intro).toBeGreaterThan(0);
  expect(s1.hp).toBe(s0.hp);                         // 안 맞는다
  expect([s1.x, s1.y]).toEqual([s0.x, s0.y]);        // 안 움직인다
  expect(s1.acting).toBe(false);                     // 공격 안 한다
  expect(s1.tele).toBe(0);

  // 준비 시간이 끝나면 보스가 움직이거나 공격한다
  await page.waitForFunction(() => window.__game.intro <= 0);
  await page.waitForFunction(([x, y]) => {
    const b = window.__game.boss;
    return !!b.act || Math.hypot(b.x - x, b.y - y) > 1;
  }, [s0.x, s0.y]);
});

test('TC-085 다음 보스로 넘어가도 준비 시간이 다시 주어진다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.waitForFunction(() => window.__game.intro <= 0);
  await page.evaluate(() => { window.__game.boss.hp = 0; });
  await page.waitForFunction(() => window.__game.pickReady);
  await page.keyboard.press('1');               // 업그레이드를 고르면 다음 보스로
  await page.waitForFunction(() => window.__game.boss.name === '바람 정령');
  const s = await state(page);
  expect(s.intro).toBeGreaterThan(STAGE.intro - 0.5);
  expect(s.acting).toBe(false);
  await page.screenshot({ path: info.outputPath('intro.png') });
});
