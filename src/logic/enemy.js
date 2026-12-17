// 경쟁 공주 보드 생성 (일차 기반 템플릿). 숫자 튜닝은 TUNE 만 고치면 된다.
import { pick } from '../core/rng.js';
import { emptyBoard } from './stats.js';
import { FINAL_DAY } from './run.js';

export const TUNE = {
  baseCards: 2,        // 1일차 카드 수
  cardsPerDay: 0.6,    // 하루당 카드 수 증가
  levelBase: -0.3,     // 평균 레벨 = levelBase + day × levelPerDay (초반은 레벨 1로 고정되고 후반이 가파르다)
  levelPerDay: 0.56,
  bossLevel: 1.06,     // 최종일(FINAL_DAY) 보스 레벨 배율
  endlessGrowth: 1.3,  // 최종일 다음 날부터 하루당 스탯 배율(지수)
  towerChance: 0.5,    // 적 건물이 포탑/치유탑(전투하는 건물)일 확률 (나머지는 오라 건물)
  towerLevel: 0.7,     // 적 포탑/치유탑의 레벨 배율 (후열이라 맞기 어려워 약하게)
};

/** 해당 일차의 적 카드 수 / 평균 레벨 */
export function enemyPlan(day, boss = false) {
  const n = boss ? 7 : Math.min(7, Math.floor(TUNE.baseCards + (day - 1) * TUNE.cardsPerDay));
  let lv = TUNE.levelBase + day * TUNE.levelPerDay;
  if (boss) lv *= TUNE.bossLevel;
  const extraPct = day > FINAL_DAY ? (TUNE.endlessGrowth ** (day - FINAL_DAY) - 1) * 100 : 0;
  return { n, lv, extraPct };
}

/**
 * @param {string[]} pool 카드 id 목록
 * @param {Record<string,any>} defs
 * @param {number} day
 * @param {() => number} rng
 * @param {() => number} nextUid
 */
export function genEnemyBoard(pool, defs, day, rng, nextUid, boss = false) {
  const { n, lv, extraPct } = enemyPlan(day, boss);
  const units = pool.filter((id) => defs[id].type === 'unit');
  const builds = pool.filter((id) => defs[id].type === 'building');
  const nb = builds.length ? (day >= 10 ? 2 : day >= 4 ? 1 : 0) : 0;
  const isTower = (id) => !!(defs[id].kw?.turret || defs[id].kw?.healAura);
  const mk = (defId) => ({
    uid: nextUid(), defId, kw: {},
    level: Math.max(1, Math.round((lv + (rng() - 0.5) * 2) * (isTower(defId) ? TUNE.towerLevel : 1))),
    buffAtk: extraPct, buffHp: extraPct,
  });
  const pickBuild = () => {
    const id = pick(rng, builds);
    if (!isTower(id) || rng() < TUNE.towerChance) return id;
    const auras = builds.filter((b) => !isTower(b));
    return auras.length ? pick(rng, auras) : id;
  };
  const picks = Array.from({ length: Math.max(1, n - nb) }, () => mk(pick(rng, units)));
  const board = emptyBoard();
  // 수호 → 전열 우선, 원거리 → 후열 우선
  const guard = picks.filter((s) => defs[s.defId].kw?.guard);
  const ranged = picks.filter((s) => defs[s.defId].kw?.ranged && !defs[s.defId].kw?.guard);
  const rest = picks.filter((s) => !guard.includes(s) && !ranged.includes(s));
  const frontOrder = [1, 2, 0, 3], backOrder = [1, 0, 2];
  const putF = (s) => { const i = frontOrder.find((k) => !board.F[k]); if (i === undefined) return false; board.F[i] = s; return true; };
  const putB = (s) => { const i = backOrder.find((k) => !board.B[k]); if (i === undefined) return false; board.B[i] = s; return true; };
  for (let k = 0; k < nb; k++) putB(mk(pickBuild()));
  for (const s of [...guard, ...rest]) putF(s) || putB(s);
  for (const s of ranged) putB(s) || putF(s);
  return board;
}
