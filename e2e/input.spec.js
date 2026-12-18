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
  // 실제 시간이 아니라 게임 시간 기준으로: 쿨타임이 0.1초 미만 남았을 때 누른다
  // (PC가 바쁘면 게임 시간이 실제 시간보다 느리게 흘러서, 실제 시간으로 재면 어긋난다)
  await page.waitForFunction(() => window.__game.player.skillT < 0.1, null, { polling: 'raf' });
  await page.locator('#game').click({ button: 'right', position: { x: 900, y: 300 } });
  // 쿨타임이 끝나면 그 클릭으로 스킬이 나가야 한다 (씹히면 skillT 가 계속 내려가 음수)
  await page.waitForFunction(cd => window.__game.player.skillT > cd - 0.5, PLAYER.skillCd, { timeout: 2000 });
});
