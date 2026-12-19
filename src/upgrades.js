// 업그레이드 8종. 얼마나 오르는지는 data.js 의 UPGRADES 에 있고, 여기서는 플레이어의 무엇을 바꾸는지만 정한다.
//   apply(p): 플레이어에 적용 / show(p): 카드에 "지금 → 고른 뒤"로 보여 줄 값
// 비율로 오르는 것은 처음 값(PLAYER)을 기준으로 더한다 → 여러 번 골라도 매번 같은 만큼 오른다.
import { PLAYER, UPGRADES as U } from './data.js';

const pct = v => Math.round(v * 100) + '%';
const sec = v => +v.toFixed(2) + '초';

export const UPGRADE = {
  atk: {
    name: '공격력 증가', desc: `공격력 ${pct(U.atk)} 증가`, icon: 'iconAtk',
    apply: p => { p.atk += PLAYER.atk * U.atk; }, show: p => `${Math.round(p.atk)}`,
  },
  dash: {
    name: '회피 횟수 증가', desc: `연속 회피 ${U.dash}회 추가`, icon: 'iconDash',
    apply: p => { p.dashMax += U.dash; p.dashes += U.dash; }, show: p => `${p.dashMax}회`,
  },
  maxHp: {
    name: '최대 체력 증가', desc: `최대 체력 ${U.maxHp} 증가 및 회복`, icon: 'iconMaxHp',
    apply: p => { p.maxHp += U.maxHp; p.hp += U.maxHp; }, show: p => `${p.hp}/${p.maxHp}`,
  },
  heal: {
    name: '체력 회복', desc: `체력 ${U.heal} 회복`, icon: 'iconHeal',
    apply: p => { p.hp = Math.min(p.maxHp, p.hp + U.heal); }, show: p => `${p.hp}/${p.maxHp}`,
  },
  skillDmg: {
    name: '스킬 피해 증가', desc: `스킬 피해 ${pct(U.skillDmg)} 증가`, icon: 'iconSkill',
    apply: p => { p.skillMult += PLAYER.skillMult * U.skillDmg; }, show: p => `${Math.round(p.atk * p.skillMult)}`,
  },
  skillCd: {                                  // 이것만 곱한다 → 여러 번 골라도 0초가 되지 않는다
    name: '스킬 쿨타임 감소', desc: `스킬 쿨타임 ${pct(U.skillCd)} 감소`, icon: 'iconClock',
    apply: p => { p.skillCd *= 1 - U.skillCd; }, show: p => sec(p.skillCd),
  },
  speed: {
    name: '이동 속도 증가', desc: `이동 속도 ${pct(U.speed)} 증가`, icon: 'iconSpeed',
    apply: p => { p.speed += PLAYER.speed * U.speed; }, show: p => `${Math.round(p.speed)}`,
  },
  iframe: {
    name: '무적 시간 증가', desc: `회피 무적 ${U.iframe}초 증가`, icon: 'iconShield',
    apply: p => { p.iframe += U.iframe; }, show: p => sec(p.iframe),
  },
};

// 서로 다른 업그레이드 3개를 무작위로 고른다. 체력이 가득하면 회복은 뺀다 (골라도 효과가 없으므로).
export function pickThree(p) {
  const left = Object.keys(UPGRADE).filter(id => id !== 'heal' || p.hp < p.maxHp);
  return Array.from({ length: 3 }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
}

// [지금 값, 고른 뒤 값]. 복사본에 적용해 보므로 플레이어는 바뀌지 않는다.
export function preview(id, p) {
  const copy = { ...p };
  UPGRADE[id].apply(copy);
  return [UPGRADE[id].show(p), UPGRADE[id].show(copy)];
}
