import { test, expect } from '@playwright/test';

// 골렘을 잡은 순간을 만든다
const kill = async page => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game && window.__game.intro <= 0);
  await page.evaluate(() => { const g = window.__game; g.player.invT = 999; g.player.hp = 4; g.boss.hp = 0; });
  await page.waitForFunction(() => window.__game.choices);
};
const stats = page => page.evaluate(() => {
  const { atk, dashMax, maxHp, hp, skillMult, skillCd, speed, iframe } = window.__game.player;
  return { atk, dashMax, maxHp, hp, skillMult, skillCd, speed, iframe };
});

test('TC-105 보스를 잡으면 카드 3장이 뜨고, 클릭하면 능력치가 바뀐 채 다음 보스로 간다', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await kill(page);
  expect(await page.evaluate(() => new Set(window.__game.choices).size)).toBe(3);
  await page.waitForFunction(() => window.__game.pickReady);
  const before = await stats(page);
  await page.mouse.move(640, 380);                        // 가운데 카드 위
  await page.waitForTimeout(100);
  await page.screenshot({ path: info.outputPath('cards.png') });
  await page.mouse.click(640, 380);
  await page.waitForFunction(() => window.__game.boss.name === '바람 정령');
  expect(await stats(page)).not.toEqual(before);
  expect(await page.evaluate(() => window.__game.choices)).toBe(null);
  expect(errors).toEqual([]);
});

test('TC-106 공격하던 클릭이 이어져도 카드가 뜨자마자 골라지지 않는다', async ({ page }) => {
  await kill(page);
  // 고를 수 없는 동안 매 프레임 가운데 카드를 클릭한다. 브라우저 안에서 돌려야 "확인"과 "클릭" 사이에 틈이 없다.
  const clicks = await page.evaluate(() => new Promise(done => {
    let n = 0;
    const tick = () => {
      if (window.__game.pickReady) return requestAnimationFrame(() => requestAnimationFrame(() => done(n)));
      document.getElementById('game').dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 640, clientY: 380 }));
      n++;
      requestAnimationFrame(tick);
    };
    tick();
  }));
  expect(clicks).toBeGreaterThan(0);
  expect(await page.evaluate(() => [window.__game.boss.name, window.__game.choices?.length])).toEqual(['땅 골렘', 3]);
});

test('TC-107 카드 밖을 클릭하면 아무것도 고르지 않는다', async ({ page }) => {
  await kill(page);
  await page.waitForFunction(() => window.__game.pickReady);
  await page.mouse.click(40, 700);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('땅 골렘');
  await page.keyboard.press('3');
  await page.waitForFunction(() => window.__game.boss.name === '바람 정령');
});
