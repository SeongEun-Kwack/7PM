// 최고 기록 (localStorage). 읽는 쪽과 쓰는 쪽이 같은 키를 쓰도록 여기서만 접근한다.
const KEY = '7pm.best14'; // 14일 런 기록 (21일 시절 기록 '7pm.best' 와 분리)

/** @returns {{bestDay?:number, victories?:number, bestHit?:number, byPrincess?:Record<string,{wins:number,bestDay:number}>}} */
export function loadRecord() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

/** 런의 현재 상태를 최고 기록에 반영 */
export function saveRecord(run, victory = false) {
  const rec = loadRecord();
  rec.bestDay = Math.max(rec.bestDay ?? 0, run.day);
  rec.byPrincess ??= {};
  const p = (rec.byPrincess[run.princess.id] ??= { wins: 0, bestDay: 0 });
  p.bestDay = Math.max(p.bestDay, run.day);
  if (victory) { rec.victories = (rec.victories ?? 0) + 1; p.wins++; }
  rec.bestHit = Math.max(rec.bestHit ?? 0, run.stats.bestHit);
  try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* 저장소 사용 불가 */ }
}
