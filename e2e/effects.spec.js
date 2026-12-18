import { test, expect } from '@playwright/test';

test('TC-018 스킬을 쓰면 충격파·불꽃 이펙트가 나온다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.player.invT = 999; });
  await page.locator('#game').click({ button: 'right', position: { x: 640, y: 300 } });
  await page.waitForFunction(() => window.__game.world.fx.some(f => f.kind === 'ring'));
  const kinds = await page.evaluate(() => window.__game.world.fx.map(f => f.kind));
  expect(kinds).toContain('ring');
  expect(kinds.filter(k => k === 'spark').length).toBeGreaterThan(5);
  await page.screenshot({ path: info.outputPath('skill-fx.png') });
});

test('TC-019 보스를 스킬로 맞히면 맞은 자리에 빛줄기가 터진다', async ({ page }) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => {
    const g = window.__game;
    g.player.invT = 999;
    g.player.x = g.boss.x; g.player.y = g.boss.y + 40;   // 보스 바로 아래
  });
  await page.locator('#game').click({ button: 'right', position: { x: 640, y: 100 } });
  await page.waitForFunction(() => window.__game.world.fx.some(f => f.kind === 'impact'));
});
