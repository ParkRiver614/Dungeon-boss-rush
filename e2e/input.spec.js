import { test, expect } from '@playwright/test';
import { PLAYER } from '../src/data.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.player.invT = 999; }); // 테스트 중에 죽지 않게
});

// 클릭은 다음 프레임에 처리되므로 50ms 기다린 뒤 상태를 읽는다.
const rightClick = async page => {
  await page.locator('#game').click({ button: 'right', position: { x: 900, y: 300 } });
  await page.waitForTimeout(50);
};

test('TC-009 스킬 쿨타임 중 연타해도, 끝날 때 저절로 나가지 않는다 (#9)', async ({ page }) => {
  await rightClick(page);                                   // 스킬 사용 → 쿨타임 시작
  expect(await page.evaluate(() => window.__game.player.skillT)).toBeGreaterThan(PLAYER.skillCd - 0.2);

  for (let i = 0; i < 5; i++) {                             // 쿨타임 초반에 연타하고 멈춘다
    await page.waitForTimeout(150);
    await rightClick(page);
  }
  await page.waitForTimeout(PLAYER.skillCd * 1000);         // 쿨타임이 확실히 끝날 때까지 기다림

  // 저절로 나갔다면 skillT 가 다시 쿨타임 값으로 올라가 있다.
  expect(await page.evaluate(() => window.__game.player.skillT)).toBeLessThan(0);
});

test('TC-009b 쿨타임이 끝나기 직전에 누른 클릭은 씹히지 않는다', async ({ page }) => {
  await rightClick(page);
  const left = await page.evaluate(() => window.__game.player.skillT);
  await page.waitForTimeout(left * 1000 - 60);              // 끝나기 0.06초 전에 누른다
  await rightClick(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.player.skillT)).toBeGreaterThan(PLAYER.skillCd - 0.5);
});
