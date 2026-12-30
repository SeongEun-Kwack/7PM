// 레갈리아: 집권 모드에서 전투에 이길 때마다 하나씩 고르는 여왕의 권능 (영구, 중첩, 상한 없음).
// apply(run) 은 logic/run.js 의 Run 인스턴스를 받는다.
// 드로우 레갈리아는 두지 않는다: 드로우가 쌓이면 카드 레벨이 끝없이 올라 집권이 끝나지 않는 런이 15%쯤 생긴다 (reign-sim 측정)
import { PRINCESS_BY_ID } from './princesses.js';

export const REGALIA = [
  { id: 'scepter',    icon: 'sword',  name: '왕홀',      desc: '모든 아군 공격 +20%',   apply: (r) => { r.mods.atkPct += 20; } },
  { id: 'mantle',     icon: 'shield', name: '망토',      desc: '모든 아군 체력 +25%',   apply: (r) => { r.mods.hpPct += 25; } },
  { id: 'treasury',   icon: 'coin',   name: '국고',      desc: '매일 골드 +4',          apply: (r) => { r.mods.goldPerDay += 4; } },
  { id: 'clockcrown', icon: 'clock',  name: '태엽 왕관', desc: '모든 아군 속도 +1',     apply: (r) => { r.mods.speedAdd += 1; } },
  { id: 'oath',       icon: 'heart',  name: '충성 서약', desc: '모든 아군 충성도 +60%', apply: (r) => { r.mods.loyPct += 60; } },
  // 하트가 가득 차 있으면 나오지 않는다
  { id: 'seal',       icon: 'halo',   name: '옥새',      desc: '하트 2개 회복', usable: (r) => r.hearts < r.maxHearts, apply: (r) => { r.hearts = Math.min(r.maxHearts, r.hearts + 2); } },
];

/** 반란 진압 보상 */
export const CROWN_JEWEL = { id: 'crownjewel', icon: 'halo', name: '대관 보석', desc: '모든 아군 공격 +50%, 체력 +50%', apply: (r) => { r.mods.atkPct += 50; r.mods.hpPct += 50; } };
export const GOLD_TREASURY = { id: 'goldtreasury', icon: 'coin', name: '황금 국고', desc: '매일 골드 +10', apply: (r) => { r.mods.goldPerDay += 10; } };

/** 가신의 반지: 진압한 찬탈자의 패시브를 내 것으로 */
export function vassalRing(princessId) {
  const p = PRINCESS_BY_ID[princessId];
  return { id: 'ring', icon: 'wing', name: '가신의 반지', desc: `${p.title} ${p.nameKo}의 패시브를 얻는다\n${p.passiveText}`, apply: (r) => { r.absorbed.push(princessId); } };
}

/** 패시브 합치기: 수치는 더하고 grant 는 키워드별로 더한다. 원본 데이터는 바꾸지 않는다 */
export function mergePassives(list) {
  const out = {};
  for (const passive of list) {
    for (const [k, v] of Object.entries(passive)) {
      if (k === 'grant') {
        out.grant ??= {};
        for (const [kw, n] of Object.entries(v)) out.grant[kw] = (out.grant[kw] ?? 0) + n;
      } else out[k] = (out[k] ?? 0) + v;
    }
  }
  return out;
}
