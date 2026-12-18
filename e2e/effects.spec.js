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
  await page.waitForFunction(() => window.__game.intro <= 0);   // 준비 시간엔 보스가 안 맞는다
  await page.locator('#game').click({ button: 'right', position: { x: 640, y: 100 } });
  await page.waitForFunction(() => window.__game.world.fx.some(f => f.kind === 'impact'));
});

test('TC-064 평타가 보스에 맞으면 스킬보다 약한 타격 이펙트가 난다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => {
    const g = window.__game;
    g.player.invT = 999; g.boss.patternT = 99; g.boss.cd = 99;
    g.player.x = g.boss.x; g.player.y = g.boss.y + 45;     // 보스 바로 아래, 평타 사거리 안
  });
  await page.waitForFunction(() => window.__game.intro <= 0);   // 준비 시간엔 보스가 안 맞는다
  await page.locator('#game').click({ button: 'left', position: { x: 640, y: 100 } });
  // 빛줄기는 0.15초만 살아 있으므로, 보이는 그 순간의 이펙트 목록을 한 번에 받아서 검사한다
  const fx = await (await page.waitForFunction(() => {
    const list = window.__game.world.fx;
    return list.some(f => f.kind === 'impact') && list.map(f => ({ kind: f.kind, scale: f.scale }));
  })).jsonValue();
  await page.screenshot({ path: info.outputPath('basic-hit.png'), clip: { x: 520, y: 100, width: 240, height: 200 } });
  expect(fx.some(f => f.kind === 'ring')).toBe(false);                 // 충격파는 스킬만
  expect(fx.find(f => f.kind === 'impact').scale).toBeLessThan(1);    // 빛줄기는 스킬보다 작게
  expect(fx.filter(f => f.kind === 'spark').length).toBeGreaterThan(0);
});

test('TC-065 평타 헛스윙에는 타격 이펙트가 없다', async ({ page }) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.locator('#game').click({ button: 'left', position: { x: 640, y: 700 } }); // 보스 반대쪽
  await page.waitForFunction(() => window.__game.player.swing);
  expect(await page.evaluate(() => window.__game.world.fx.filter(f => f.kind !== 'flash').length)).toBe(0);
});