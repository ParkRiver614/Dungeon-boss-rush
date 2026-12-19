// 게임의 모든 수치는 이 파일 한 곳에서만 정한다 (SSOT).
// 시간은 초, 거리는 픽셀(캔버스 640x360 기준), 각도는 도(degree).

export const ARENA = { w: 640, h: 360, wall: 16 };

// 입력: 쿨타임이 끝나기 조금 전에 누른 것은 이 시간(초) 안에 쓸 수 있으면 살려 준다. 지나면 버린다.
export const INPUT = { buffer: 0.15 };

export const PLAYER = {
  hp: 10,
  r: 7,
  speed: 180,
  atk: 10,          // 기본 공격 피해
  atkCd: 0.35,      // 기본 공격 간격
  atkRange: 46,     // 기본 공격 사거리
  atkArc: 110,      // 기본 공격 부채꼴 각도
  skillMult: 3,     // 스킬 피해 = atk x skillMult
  skillCd: 4,
  skillRange: 52,
  skillArc: 200,
  swingTime: 0.15,  // 칼 휘두르는 애니메이션 길이
  dashSpeed: 520,
  dashTime: 0.18,
  iframe: 0.25,     // 회피 무적 시간
  dashCd: 1,        // 회피 1회 충전 시간
  dashes: 1,        // 연속 회피 횟수
  hitInv: 0.6,      // 맞은 뒤 잠깐 무적 (연속으로 맞는 것 방지)
  knockTime: 0.15,  // 밀려나는 데 걸리는 시간
};

// 스테이지: 보스가 나타나고 intro 초 동안은 움직이지도 공격하지도 않고 맞지도 않는다 (플레이어 준비 시간)
// pickDelay: 업그레이드 카드가 뜨고 이 시간 동안은 고를 수 없다 (공격하던 클릭이 카드를 잘못 고르는 것 방지)
// clearDelay: 마지막 보스를 잡고 보물방으로 넘어갈 때까지
export const STAGE = { intro: 2, pickDelay: 0.8, clearDelay: 1.5 };

// 업그레이드로 오르는 양. 비율은 0.25 = 25%. 무엇이 바뀌는지는 upgrades.js 참고
export const UPGRADES = {
  atk: 0.25,       // 공격력 (스킬 피해도 공격력에 비례해서 같이 오른다)
  dash: 1,         // 연속 회피 횟수
  maxHp: 2,        // 최대 체력, 그만큼 회복
  heal: 4,         // 현재 체력
  skillDmg: 0.4,   // 스킬 피해
  skillCd: 0.25,   // 스킬 쿨타임 감소
  speed: 0.15,     // 이동 속도
  iframe: 0.1,     // 회피 무적 시간(초)
};

// 보스 순서 (앞에서부터 싸운다)
export const BOSS_ORDER = ['golem', 'wind', 'fire'];

// 보스 이동: 플레이어에게서 near~far 픽셀 떨어진 자리를 골라 걸어간다 (near, far, speed 는 보스마다)
// every: 목적지를 다시 고르는 간격(초) / minStep: 이보다 가까운 자리는 안 고름 / tries: 후보 개수
export const ROAM = { every: 1.5, minStep: 50, tries: 24 };

// 보스. delay = 빨간 예고가 보이는 시간, dmg = 피해, arc = 부채꼴 각도(도)
// gap ~ gap+gapRand 초 = 큰 패턴이 끝나고 다음 큰 패턴까지 쉬는 시간 (평소 공격은 그 사이에도 함)
// 난이도 곡선: 뒤 보스일수록 체력↑, 휴식↓ (test/difficulty.test.js 가 이 순서를 지킨다)
export const BOSSES = {
  golem: {
    name: '땅 골렘', hp: 450, r: 18, speed: 40, gap: 2.5, gapRand: 1.2,
    near: 35, far: 90,   // 주먹 쿨타임 동안만 돌아다닌다. 그 밖에는 곧장 다가온다
    punch: { reach: 40, range: 50, arc: 100, delay: 0.5, dmg: 1, recover: 0.4, cd: 1 },
    slam:  { delay: 1.2, crouch: 0.4, r: 44, dmg: 2, shards: 8, shardSpeed: 150, shardDmg: 1, shardR: 6, rest: 1 },
    throw: { delay: 1, len: 700, w: 22, dmg: 2, speed: 380, recover: 0.5 }, // w = 경고 직선 폭 = 돌 지름
  },
  wind: {
    name: '바람 정령', hp: 600, r: 14, speed: 95, gap: 1.7, gapRand: 0.9,
    near: 130, far: 240, // 플레이어가 near 보다 가까우면 도망간다
    shard:   { every: 1.1, delay: 0.4, len: 300, w: 6, speed: 260, dmg: 1, r: 4 },         // 평소: 바람 파편
    // 돌풍: 넓은 부채꼴 예고 delay 초 → 그 안에 있으면 dmg + 보스 반대쪽으로 push 픽셀 밀려남
    gust:    { delay: 0.85, range: 240, arc: 70, dmg: 1, push: 80, recover: 0.4 },
    // speed: 플레이어(180)보다 느림 / life: 유지 시간 / cd: 소환부터 다음 소환까지 최소 시간 (그 전엔 돌풍)
    // spawnDist: 보스 앞 몇 픽셀에 생기는지
    tornado: { delay: 0.8, r: 14, spawnDist: 30, speed: 110, life: 4.5, cd: 9, dmg: 1, tickCd: 1, recover: 0.4 },
  },
  fire: {
    name: '불 악마', hp: 800, r: 18, speed: 80, gap: 1.5, gapRand: 0.8,
    near: 70, far: 160,  // 플레이어가 near 보다 가까우면 빠져나간다
    normalEvery: 1.7, // 평소 공격 간격. 포물선 화염구(lob)와 직선 연발(burst)을 번갈아 쓴다
    // 포물선 화염구: min~max 개(하나는 플레이어 자리, 나머지는 주변 spread 안), 떨어질 자리 빨간 원 delay 초 → 폭발
    lob:   { delay: 0.7, min: 2, max: 3, r: 26, spread: 70, dmg: 1 },
    // 직선 연발: 경고선 delay 초 → 같은 방향으로 count 발을 interval 초 간격으로
    burst: { delay: 0.4, count: 4, interval: 0.1, len: 300, w: 10, speed: 320, dmg: 1, r: 4 },
    breath:   { delay: 0.7, len: 420, w: 40, dmg: 2, recover: 0.25 },             // 불 뿜기: 직선
    // 불바다: 원 min~max 개(하나는 플레이어 자리, 나머지는 그 주변 spread 안) → 불기둥 dmg, 그 자리에 불 장판
    sea:      { delay: 0.9, min: 4, max: 5, r: 30, spread: 140, dmg: 1,
                fieldLife: 8, fieldDmg: 1, fieldTick: 0.5, recover: 0.25 },
  },
};
