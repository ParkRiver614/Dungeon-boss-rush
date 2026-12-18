// 게임의 모든 수치는 이 파일 한 곳에서만 정한다 (SSOT).
// 시간은 초, 거리는 픽셀(캔버스 640x360 기준), 각도는 도(degree).

export const ARENA = { w: 640, h: 360, wall: 16 };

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
  dashSpeed: 520,
  dashTime: 0.18,
  iframe: 0.25,     // 회피 무적 시간
  dashCd: 1,        // 회피 1회 충전 시간
  dashes: 1,        // 연속 회피 횟수
  hitInv: 0.6,      // 맞은 뒤 잠깐 무적 (연속으로 맞는 것 방지)
};
