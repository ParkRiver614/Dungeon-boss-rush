import { test, expect } from '@playwright/test';

test('TC-060 바닥이 단색이 아니라 던전 돌 타일 무늬다', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.boss.patternT = 99; window.__game.boss.cd = 99; });
  await page.waitForTimeout(200);
  // 보스·플레이어가 없는 왼쪽 아래 바닥 영역(게임 좌표 40~200, 230~330)의 색 종류를 센다
  const colors = await page.evaluate(() => {
    const c = document.getElementById('game');
    const s = c.width / 640;
    const d = c.getContext('2d').getImageData(40 * s, 230 * s, 160 * s, 100 * s).data;
    const set = new Set();
    for (let i = 0; i < d.length; i += 4 * 7) set.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3));
    return set.size;
  });
  expect(colors).toBeGreaterThan(8);
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('dungeon.png') });
});
