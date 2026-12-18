import { test, expect } from '@playwright/test';
import { PLAYER } from '../src/data.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { window.__game.player.invT = 999; }); // 테스트 중에 죽지 않게
});

const rightClick = page => page.locator('#game').click({ button: 'right', position: { x: 900, y: 300 } });

test('TC-009 스킬 쿨타임 중 연타해도, 끝날 때 저절로 나가지 않는다 (#9)', async ({ page }) => {
  await rightClick(page);                                   // 스킬 사용 → 쿨타임 시작
  await page.waitForFunction(cd => window.__game.player.skillT > cd - 0.2, PLAYER.skillCd);

  for (let i = 0; i < 5; i++) {                             // 쿨타임 중에 연타하고 멈춘다
    await page.waitForTimeout(150);
    await rightClick(page);
  }
  // 게임 시간 기준으로 지켜본다: 쿨타임이 끝나고 0.3초 더 지날 때까지 스킬이 다시 나가면(skillT 가 뛰어오르면) 실패.
  // (실제 시간으로 4초를 기다리면, PC가 바쁠 때 게임 시간이 덜 흘러서 어긋난다)
  const result = await page.evaluate(() => new Promise(done => {
    const p = window.__game.player;
    let prev = p.skillT;
    (function tick() {
      if (p.skillT > prev + 1) return done('fired by itself');
      if (p.skillT < -0.3) return done('quiet');
      prev = p.skillT;
      requestAnimationFrame(tick);
    })();
  }));
  expect(result).toBe('quiet');
});

test('TC-009b 쿨타임이 끝나기 직전에 누른 클릭은 씹히지 않는다', async ({ page }) => {
  await rightClick(page);
  await page.waitForFunction(cd => window.__game.player.skillT > cd - 0.2, PLAYER.skillCd);   // 첫 스킬이 나감
  // 실제 시간이 아니라 게임 시간 기준으로: 쿨타임이 0.1초 미만 남았을 때 누른다
  // (PC가 바쁘면 게임 시간이 실제 시간보다 느리게 흘러서, 실제 시간으로 재면 어긋난다)
  await page.waitForFunction(() => window.__game.player.skillT < 0.1, null, { polling: 'raf' });
  await page.locator('#game').click({ button: 'right', position: { x: 900, y: 300 } });
  // 쿨타임이 끝나면 그 클릭으로 스킬이 나가야 한다 (씹히면 skillT 가 계속 내려가 음수)
  await page.waitForFunction(cd => window.__game.player.skillT > cd - 0.5, PLAYER.skillCd, { timeout: 2000 });
});
