import { format } from '../core/bignum.js';

// 키워드 사전 (표시명/설명). 실제 효과는 logic/combat.js · logic/stats.js 에서 처리
// val=true 인 키워드는 수치 X 를 가지며, 카드 레벨 배율(레벨×2^별)로 함께 커진다.
export const KEYWORDS = {
  guard:     { ko: '수호',     desc: '적이 먼저 공격하는 대상' },
  ranged:    { ko: '원거리',   desc: '후열에서도 공격' },
  seduce:    { ko: '유혹',     val: true, desc: '공격 시 대상 충성도 -X' },
  heal:      { ko: '치유',     val: true, desc: '매 라운드: 가장 다친 아군 체력 +X' },
  shield:    { ko: '보호막',   desc: '첫 피해 1회 무효' },
  faith:     { ko: '신앙',     desc: '충성도 감소 면역' },
  mercenary: { ko: '용병',     desc: '골드 5당 공격 +1 (레벨 배율 적용)' },
  sacrifice: { ko: '희생',     val: true, desc: '쓰러지면 아군 전원 공격 +X' },
  curse:     { ko: '저주',     val: true, desc: '공격 시 대상 공격 -X' },
  steal:     { ko: '영구 포섭', desc: '쓰러뜨리거나 변절시킨 적 카드를 승리 시 손패로' },
  haste:     { ko: '신속',     desc: '라운드당 공격 +1회 (속도와 별개)' },
  free:      { ko: '자유',     desc: '수호, 레인 무시, 체력이 가장 낮은 적을 공격. 사기 저하 면역' },
  duel:      { ko: '결투',     desc: '전열에서 마주 본 적에게 피해 ×2' },
  valor:     { ko: '기백',     desc: '공격 + 현재 충성도' },
  turret:    { ko: '포탑',     desc: '후열 건물. 속도 순서로 체력이 가장 낮은 적을 쏜다. 충성도 영향 없음' },
  healAura:  { ko: '치유탑',   val: true, desc: '매 라운드: 인접 전열 아군 체력 +X (최대 체력까지)' },
};

/** {guard:1, seduce:2} → "수호 · 유혹 2" */
export function kwLabel(kw = {}) {
  return Object.entries(kw)
    .filter(([k]) => KEYWORDS[k])
    .map(([k, v]) => (KEYWORDS[k].val ? `${KEYWORDS[k].ko} ${format(v)}` : KEYWORDS[k].ko))
    .join(', ');
}

export const TYPE_KO = { unit: '유닛', building: '건물', spell: '주문' };
