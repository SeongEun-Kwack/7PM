// 이벤트 데이터 (RULES §3.2). apply(run) 은 logic/run.js 의 Run 인스턴스를 받는다.
import { FINAL_DAY } from '../logic/run.js';

// 2일차 다과회 — 칙령 3택 1 (영구)
export const DECREES = [
  { id: 'gold',   icon: 'coin',   name: '황금 칙령', desc: '매일 골드 +3',            apply: (r) => { r.mods.goldPerDay += 3; } },
  { id: 'hp',     icon: 'shield', name: '근위 칙령', desc: '모든 아군 체력 +30%',        apply: (r) => { r.mods.hpPct += 30; } },
  { id: 'atk',    icon: 'sword',  name: '검의 칙령', desc: '모든 아군 공격 +25%',       apply: (r) => { r.mods.atkPct += 25; } },
  { id: 'speed',  icon: 'clock',  name: '시계 칙령', desc: '모든 아군 속도 +1',        apply: (r) => { r.mods.speedAdd += 1; } },
  { id: 'loy',    icon: 'heart',  name: '충성 칙령', desc: '모든 아군 충성도 +100%',   apply: (r) => { r.mods.loyPct += 100; } },
  { id: 'draw',   icon: 'eye',    name: '왕실 우편', desc: '매일 드로우 +1 (중첩)',    apply: (r) => { r.mods.drawPerDay += 1; } },
];

// 3일차 요정 대모 — 축복 3택 1
export const BLESSINGS = [
  { id: 'hearts', icon: 'heart', name: '생명의 실',   desc: '하트 2개 회복',          apply: (r) => { r.hearts = Math.min(r.maxHearts, r.hearts + 2); } },
  { id: 'purse',  icon: 'coin',  name: '요정의 지갑', desc: '골드 +12',               apply: (r) => { r.gold += 12; } },
  { id: 'glass',  icon: 'halo',  name: '유리 구두',   desc: '모든 아군 공격, 체력 +15%',  apply: (r) => { r.mods.atkPct += 15; r.mods.hpPct += 15; } },
];

/** 일차 → 이벤트 종류 */
export function eventFor(day) {
  if (day === 2) return 'tea';
  if (day === 3) return 'fairy';
  if (day === 5 || day === 9 || day === 12) return 'shop';
  if (day > FINAL_DAY && (day - FINAL_DAY) % 4 === 0) return 'shop'; // 엔들리스: 4일마다
  // TODO: 청혼 사절(5~6일차), 티아라 소켓(8일차), 프리즘 공주(10일차) (RULES §3.2)
  return null;
}

export const EVENT_INFO = {
  tea:   { title: '왕실 다과회', sub: '칙령을 하나 선포하세요' },
  fairy: { title: '요정 대모의 방문', sub: '축복을 하나 고르세요' },
  shop:  { title: '보석상', sub: '골드로 카드를 사세요. 살수록 비싸져요' },
};
