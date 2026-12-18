import { test, expect } from '@playwright/test';

// 테스트 이름의 TC 번호는 docs/test-cases.md 와 같다.

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/?e2e');                       // ?e2e 면 window.__game 으로 게임 상태를 읽을 수 있다
  await page.waitForFunction(() => window.__game);
});

test('TC-001 게임이 에러 없이 열린다', async ({ page }) => {
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.__game.player.hp)).toBe(10);
  expect(await page.evaluate(() => window.__game.boss.name)).toBe('땅 골렘');
});

test('TC-002 D 키를 누르고 있으면 오른쪽으로 움직인다', async ({ page }) => {
  const x0 = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__game.player.x)).toBeGreaterThan(x0 + 20);
});

test('TC-004 캔버스에서 오른쪽 클릭해도 브라우저 메뉴가 뜨지 않는다', async ({ page }) => {
  const prevented = await page.evaluate(() => {
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.getElementById('game').dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true);
});

test('TC-015 글씨가 흐리지 않게, 캔버스 해상도가 화면에 보이는 크기 이상이다', async ({ page }) => {
  const [backing, shown] = await page.evaluate(() => {
    const c = document.getElementById('game');
    return [c.width, c.getBoundingClientRect().width * devicePixelRatio];
  });
  expect(backing).toBeGreaterThanOrEqual(shown);
});
test('TC-013 스킬·회피를 쓰면 발밑 아이콘에 쿨타임이 보인다', async ({ page }, info) => {
  await page.locator('#game').click({ button: 'right', position: { x: 800, y: 300 } });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__game.player.skillT > 0 && window.__game.player.dashes === 0);
  await page.evaluate(() => { window.__game.boss.hp -= 120; });   // 보스 체력 바도 줄어든 모습으로
  await page.screenshot({ path: info.outputPath('hud.png') });
});
test('TC-063 공격력은 왼쪽 위가 아니라 플레이어 발밑 아이콘에 보인다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.waitForTimeout(200);
  // 왼쪽 위(게임 좌표 16~90, 2~18)에 흰 글씨 픽셀이 없어야 한다
  const white = await page.evaluate(() => {
    const c = document.getElementById('game'), s = c.width / 640;
    const d = c.getContext('2d').getImageData(16 * s, 2 * s, 74 * s, 16 * s).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230) n++;
    return n;
  });
  expect(white).toBe(0);
  await page.screenshot({ path: info.outputPath('atk-icon.png') });
});
test('TC-066 공격력은 HP 바 왼쪽 같은 줄에 칼 아이콘 + 숫자로 보인다', async ({ page }, info) => {
  await page.goto('/?e2e');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { const g = window.__game; g.boss.patternT = 99; g.boss.cd = 99; g.boss.x = 100; g.boss.y = 60; });
  await page.waitForTimeout(200);
  const p = await page.evaluate(() => ({ x: window.__game.player.x, y: window.__game.player.y, maxHp: window.__game.player.maxHp }));
  // HP 바 바로 왼쪽(바 왼쪽 끝에서 2~22px, 바 높이 줄)에 흰 글씨 픽셀이 있어야 한다
  const barLeft = p.x - (p.maxHp * 5 - 1) / 2;
  const white = await page.evaluate(([x, y]) => {
    const c = document.getElementById('game'), s = c.width / 640;
    const d = c.getContext('2d').getImageData((x - 22) * s, (y - 31) * s, 20 * s, 12 * s).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230) n++;
    return n;
  }, [barLeft, p.y]);
  expect(white).toBeGreaterThan(10);
  await page.screenshot({ path: info.outputPath('atk-beside-hp.png'), clip: { x: p.x * 2 - 80, y: p.y * 2 - 80, width: 160, height: 140 } });
});