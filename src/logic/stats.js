// 보드 카드 → 전투용 유닛 스탯 계산 (레벨/별 배율, 영구 버프, 공주 패시브, 건물 오라, 용병)
import { KEYWORDS } from '../data/keywords.js';
import { format } from '../core/bignum.js';

/** 3레벨마다 별 +1 */
export const starsOf = (level) => Math.floor(level / 3);
/** 스탯 배율 = 레벨 × 2^별 */
export const mult = (level) => level * 2 ** starsOf(level);
/** 속도는 별로만 성장 (행동 횟수 폭주 방지) [구현] */
export const speedMult = (level) => 2 ** starsOf(level);

/** 공격하는 건물(포탑) */
export const isTurret = (def) => def.type === 'building' && !!def.kw?.turret;

export const emptyBoard = () => ({ F: [null, null, null, null], B: [null, null, null] });

/** 후열 Bi 가 버프하는 전열 인덱스 */
export const auraTargets = (i) => [i, i + 1];

/** 키워드 합치기: 수치 키워드는 값을 더하고 배율 m 을 곱한다 */
function addKw(into, kw = {}, m = 1) {
  for (const [k, v] of Object.entries(kw)) {
    if (KEYWORDS[k]?.val) into[k] = (into[k] ?? 0) + v * m;
    else into[k] = 1;
  }
}

/**
 * 보드 → 전투 유닛 배열
 * @param {{F:any[],B:any[]}} board  slot = {uid, defId, level, buffAtk, buffHp, kw}
 * @param {Record<string,any>} defs  카드 정의 맵
 * @param {{passive?:any, mods?:any, gold?:number}} o
 */
export function buildSide(board, defs, { passive = {}, mods = {}, gold = 0 } = {}) {
  const pct = (k) => (passive[k] ?? 0) + (mods[k] ?? 0);
  const units = [];
  const at = {};
  for (const row of ['F', 'B']) {
    board[row].forEach((s, i) => {
      if (!s) return;
      const def = defs[s.defId];
      if (def.type !== 'unit' && !isTurret(def)) return; // 포탑 건물도 전투 유닛
      const m = mult(s.level);
      const st = def.stats;
      const kw = {};
      addKw(kw, def.kw, m);
      addKw(kw, s.kw, m);
      addKw(kw, passive.grant, m);
      let atk = st.atk * m * (1 + (s.buffAtk + pct('atkPct')) / 100) + (s.flatAtk ?? 0);
      if (kw.mercenary) atk += Math.floor(gold / 5) * m;
      if (isTurret(def)) { kw.turret = 1; kw.ranged = 1; }
      const u = {
        uid: s.uid, defId: s.defId, row, i, level: s.level, kw,
        hp: st.hp * m * (1 + (s.buffHp + pct('hpPct')) / 100),
        atk,
        loyalty: st.loyalty * m * (1 + pct('loyPct') / 100),
        speed: st.speed * speedMult(s.level) + pct('speedAdd') + (s.flatSpeed ?? 0),
      };
      units.push(u);
      at[row + i] = u;
      if (def.type === 'building') u.isBuilding = true;
    });
  }
  // 건물 오라: 인접 전열 유닛 강화
  board.B.forEach((s, i) => {
    if (!s) return;
    const def = defs[s.defId];
    if (def.type !== 'building') return;
    const a = def.aura ?? {}, m = mult(s.level);
    const heal = (def.kw?.healAura ?? 0) * m; // 치유탑: 인접 전열 아군에게 라운드마다 회복
    for (const fi of auraTargets(i)) {
      const u = at['F' + fi];
      if (!u) continue;
      if (heal) (u.auraHeals ??= []).push({ src: s.uid, amount: heal });
      if (a.atk) u.atk *= 1 + (a.atk * m) / 100;
      if (a.hp) u.hp *= 1 + (a.hp * m) / 100;
      if (a.loyalty) u.loyalty *= 1 + (a.loyalty * m) / 100;
      if (a.speed) u.speed += a.speed * speedMult(s.level);
      addKw(u.kw, a.grant, m);
    }
  });
  for (const u of units) {
    u.hp = Math.max(1, Math.round(u.hp));
    u.maxHp = u.hp;
    u.atk = Math.round(u.atk);
    u.loyalty = Math.max(1, Math.round(u.loyalty));
  }
  return units;
}

/** 건물 오라 설명 (레벨 배율 포함) */
export function auraText(def, level = 1) {
  const a = def.aura ?? {}, m = mult(level), sm = speedMult(level);
  const parts = [];
  if (a.atk) parts.push(`공격 +${Math.round(a.atk * m)}%`);
  if (a.hp) parts.push(`체력 +${Math.round(a.hp * m)}%`);
  if (a.loyalty) parts.push(`충성 +${Math.round(a.loyalty * m)}%`);
  if (a.speed) parts.push(`속도 +${a.speed * sm}`);
  for (const [k, v] of Object.entries(a.grant ?? {})) parts.push(KEYWORDS[k].val ? `${KEYWORDS[k].ko} ${v * m}` : KEYWORDS[k].ko);
  return parts.length ? `인접 전열: ${parts.join(', ')}` : '';
}

/** 건물 카드 설명: 오라 + 키워드(포탑·치유탑 등, 레벨 배율 적용) */
export function buildingText(def, level = 1) {
  const m = mult(level);
  const kws = Object.entries(def.kw ?? {}).filter(([k]) => KEYWORDS[k])
    .map(([k, v]) => (KEYWORDS[k].val ? `${KEYWORDS[k].ko} ${format(v * m)}` : KEYWORDS[k].ko));
  return [auraText(def, level), ...kws].filter(Boolean).join(' · ');
}
