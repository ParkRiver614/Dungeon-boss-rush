import { test, expect } from '@playwright/test';

test('TC-024 쓰로잉: 예고가 끝나면 돌이 화면에 날아간다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => {
    const g = window.__game;
    g.player.invT = 999;
    g.boss.patternT = 0;
    Math.random = () => 0.9;          // 다음 큰 패턴을 쓰로잉으로 고정
  });
  await page.waitForTimeout(1150);    // 예고 1초 + 조금
  const rock = await page.evaluate(() => window.__game.world.shots.find(s => s.sprite === 'rock'));
  expect(rock).toBeTruthy();
  await page.screenshot({ path: info.outputPath('rock.png') });
});
