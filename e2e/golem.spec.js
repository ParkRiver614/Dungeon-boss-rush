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

test('TC-022 강하 착지 후 돌조각 파편이 8방향으로 튄다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => {
    const g = window.__game;
    g.player.invT = 999;
    g.boss.patternT = 0;
    Math.random = () => 0.1;          // 다음 큰 패턴을 강하로 고정
  });
  await page.waitForFunction(() => window.__game.world.shots.filter(s => s.sprite === 'shard').length === 8);
  await page.waitForTimeout(150);     // 파편이 조금 퍼진 뒤
  const b = await page.evaluate(() => ({ x: window.__game.boss.x, y: window.__game.boss.y }));
  await page.screenshot({ path: info.outputPath('shards.png'), clip: { x: b.x * 2 - 120, y: b.y * 2 - 120, width: 240, height: 240 } });
});