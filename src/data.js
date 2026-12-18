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
  atkRange: 34,     // 기본 공격 사거리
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
};

// 보스. delay = 빨간 예고가 보이는 시간, dmg = 피해, arc = 부채꼴 각도(도)
// gap ~ gap+gapRand 초 = 큰 패턴이 끝나고 다음 큰 패턴까지 쉬는 시간 (평소 공격은 그 사이에도 함)
export const BOSSES = {
  golem: {
    name: '땅 골렘', hp: 500, r: 18, speed: 40, gap: 2, gapRand: 1.2,
    punch: { reach: 40, range: 50, arc: 100, delay: 0.5, dmg: 1, recover: 0.4, cd: 1 },
    slam:  { delay: 1.2, crouch: 0.4, r: 44, dmg: 2, shards: 8, shardSpeed: 150, shardDmg: 1, rest: 1 },
    throw: { delay: 1, len: 700, w: 22, dmg: 2, speed: 380, recover: 0.5 }, // w = 경고 직선 폭 = 돌 지름
  },
};
