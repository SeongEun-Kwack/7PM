// 렌더 없는 밸런스 시뮬레이션: node tests/sim.js [runs=300]
// 공주 7명 × N런 (시드 구분), 탐욕 AI. 정책: ①매치 ②유닛→빈 전열→빈 후열(원거리 후열 먼저) ③건물→빈 후열
// ④대상 주문→최고 레벨 유닛 ⑤자리 없으면 최저 레벨 교체 or 최약 카드 버리기 ⑥가장 강한 1장 이월 ⑦칙령 ATK/HP 우선, 보상은 자기 공주 카드 ⑧골드≥비용+10 일 때만 리롤
import { readFileSync } from 'node:fs';
import { Run, FINAL_DAY } from '../src/logic/run.js';
import { PRINCESSES } from '../src/data/princesses.js';

const CARDS = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url), 'utf8'));
const DEFS = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const FRONT = [1, 2, 0, 3], BACK = [1, 0, 2];

const score = (r, defId) => {
  const d = DEFS[defId];
  let s;
  if (d.type === 'unit') s = 10 + d.stats.hp * d.stats.atk / 4 + Object.keys(d.kw ?? {}).length * 2;
  else if (d.type === 'building') s = d.kw?.turret ? 14 : 8;
  else s = 4;
  if (d.princess === r.princess.id) s += 3;
  return s;
};
const boardHas = (r, defId) => r.slots().some((x) => x.s?.defId === defId);
const slotScore = (r, x) => (x.s.level * 100 + score(r, x.s.defId));

function ownCardBonus(r, id) { return DEFS[id].princess === r.princess.id ? 100 : 0; }
const bestOf = (r, ids) => ids.slice().sort((a, b) => ownCardBonus(r, b) + score(r, b) - ownCardBonus(r, a) - score(r, a))[0];

/** 이 카드로 할 수 있는 최선의 행동 [우선순위, ref|null] 또는 null */
function plan(r, card) {
  const d = r.def(card), slots = r.slots();
  const ok = (ref) => !!r.dropAction(card, ref);
  if (d.type === 'unit' || d.type === 'building') {
    const m = slots.filter((x) => x.s?.defId === d.id).sort((a, b) => b.s.level - a.s.level)[0];
    if (m) return [100, { row: m.row, i: m.i }];
    if (d.type === 'building') {
      const i = BACK.find((k) => !r.board.B[k]);
      if (i !== undefined) return [50, { row: 'B', i }];
    } else {
      const order = d.kw?.ranged ? [['B', BACK], ['F', FRONT]] : [['F', FRONT], ['B', BACK]];
      for (const [row, idx] of order) { const i = idx.find((k) => !r.board[row][k]); if (i !== undefined) return [60, { row, i }]; }
    }
    // 자리 없음: 최저 레벨 슬롯 교체 (새 카드가 더 강할 때만)
    const cand = slots.filter((x) => x.s && ok({ row: x.row, i: x.i })).sort((a, b) => slotScore(r, a) - slotScore(r, b))[0];
    if (cand && score(r, d.id) > score(r, cand.s.defId) && cand.s.level === 1) return [20, { row: cand.row, i: cand.i }];
    return null;
  }
  const sp = d.spell;
  if (r.castBlock(card)) return null;
  const units = slots.filter((x) => x.s && DEFS[x.s.defId].type === 'unit');
  const topUnit = units.sort((a, b) => slotScore(r, b) - slotScore(r, a))[0];
  switch (sp.type) {
    case 'gold': case 'draw': return [90, null];
    case 'buffFront': case 'buffSpeed': return [70, null];
    case 'rewind': return r.rewindOptions().length ? [30, null] : null;
    case 'swap': return [55, null];
    case 'levelUp': { const t = slots.filter((x) => x.s).sort((a, b) => slotScore(r, b) - slotScore(r, a))[0]; return t ? [80, { row: t.row, i: t.i }] : null; }
    case 'copy': { const t = slots.filter((x) => x.s).sort((a, b) => slotScore(r, b) - slotScore(r, a))[0]; return t ? [40, { row: t.row, i: t.i }] : null; }
    case 'sacrificeBuff': {
      if (units.length < 3) return null;
      const t = units[units.length - 1]; return [45, { row: t.row, i: t.i }];
    }
    case 'invest': return topUnit && r.gold >= 10 ? [65, { row: topUnit.row, i: topUnit.i }] : null;
    default: return topUnit ? [75, { row: topUnit.row, i: topUnit.i }] : null; // grant 등
  }
}

function doSwap(r, card) {
  const pairs = r.swapPairs();
  if (!pairs.length) return false;
  const lvl = (s) => s.level * 100 + score(r, s.defId);
  // 내 최약 카드 ↔ 적 최강 카드
  pairs.sort((p, q) => (lvl(r.rival.board[q.foe.row][q.foe.i]) - lvl(r.board[q.own.row][q.own.i])) - (lvl(r.rival.board[p.foe.row][p.foe.i]) - lvl(r.board[p.own.row][p.own.i])));
  const best = pairs[0];
  const gain = lvl(r.rival.board[best.foe.row][best.foe.i]) - lvl(r.board[best.own.row][best.own.i]);
  if (gain <= 0) return false;
  return !!r.swap(card.uid, best.own, best.foe);
}

function resolvePending(r) {
  let guard = 5;
  while ((r.pendingDiscover || r.pendingRewind) && guard--) {
    if (r.pendingDiscover) r.chooseDiscover(bestOf(r, r.pendingDiscover));
    if (r.pendingRewind) { const o = r.pendingRewind; if (o.length) r.chooseRewind(bestOf(r, o)); else r.pendingRewind = null; }
  }
}

function prep(r) {
  let guard = 80;
  while (r.canSpend && guard--) {
    resolvePending(r);
    if (!r.canSpend) break;
    // 이월할 가장 강한 카드 (단, 보드에 같은 카드가 있어 매치 가능하면 쓰는 쪽이 낫다)
    const keep = r.hand.slice().sort((a, b) => score(r, b.defId) - score(r, a.defId))[0];
    let best = null;
    for (const c of r.hand) {
      if (c === keep) continue;
      const p = plan(r, c);
      if (p && (!best || p[0] > best.p[0])) best = { c, p };
    }
    if (best) {
      if (r.def(best.c).spell?.type === 'swap') {
        if (!doSwap(r, best.c)) r.discard(best.c.uid);
      } else if (!r.play(best.c.uid, best.p[1])) r.discard(best.c.uid);
    } else {
      // 쓸 수 없는 카드 → 가장 약한 카드를 버림 (keep 제외)
      const weakest = r.hand.filter((c) => c !== keep).sort((a, b) => score(r, a.defId) - score(r, b.defId))[0];
      r.discard(weakest.uid);
    }
  }
  resolvePending(r);
}

function handleEvent(r, kind) {
  if (kind === 'tea') {
    const ch = r.eventChoices('tea');
    const pref = ['atk', 'hp', 'speed', 'loy', 'gold', 'draw'];
    ch.sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id));
    r.applyChoice(ch[0]);
  } else if (kind === 'fairy') {
    const ch = r.eventChoices('fairy');
    r.applyChoice(ch.find((c) => c.id === 'glass') ?? ch[0]);
  } else if (kind === 'shop') {
    let offer = r.shopOffer();
    // 리롤은 골드 ≥ 비용 + 10 일 때만, 내 공주 카드가 없을 때
    while (!offer.some((id) => DEFS[id].princess === r.princess.id) && r.gold >= r.shopRerollCost() + 10) offer = r.rerollShop(offer);
    const pick = bestOf(r, offer);
    if (r.gold >= r.shopPrice() + 3) r.buy(pick);
  }
}

function claimReward(r, rewards) {
  let cur = rewards;
  while (!cur.some((id) => DEFS[id].princess === r.princess.id) && r.gold >= r.rewardRerollCost() + 10) {
    cur = r.rerollReward({ pool: r.rival.pool, shown: cur });
  }
  r.takeReward(bestOf(r, cur));
}

/** 한 런을 끝까지. 반환 {won, day} */
export function playRun(princessId, seed) {
  const r = new Run({ princessId, cards: CARDS, seed });
  for (let safety = 0; safety < 40; safety++) {
    const { event } = r.startDay();
    if (event) handleEvent(r, event);
    prep(r);
    const { end } = r.fight();
    const out = r.applyResult(end);
    if (out.victory) return { won: true, day: r.day };
    if (out.over) return { won: false, day: r.day };
    if (out.rewards) claimReward(r, out.rewards);
  }
  return { won: false, day: r.day };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = Number(process.argv[2] ?? 300) || 300;
  const t0 = Date.now();
  const rows = [];
  for (const p of PRINCESSES) {
    let wins = 0, days = 0;
    for (let k = 0; k < N; k++) {
      const res = playRun(p.id, 1000 + k * 7919 + p.id.length * 31);
      if (res.won) wins++;
      days += res.day;
    }
    rows.push({ princess: p.id, name: p.nameKo, win: wins / N, day: days / N });
  }
  console.log(`runs/princess=${N}  FINAL_DAY=${FINAL_DAY}`);
  console.log('princess'.padEnd(12) + 'name'.padEnd(10) + 'winRate'.padStart(9) + 'avgDay'.padStart(9));
  for (const x of rows) console.log(x.princess.padEnd(12) + x.name.padEnd(10) + (x.win * 100).toFixed(1).padStart(8) + '%' + x.day.toFixed(2).padStart(9));
  const avg = (k) => rows.reduce((s, x) => s + x[k], 0) / rows.length;
  console.log('ALL'.padEnd(22) + (avg('win') * 100).toFixed(1).padStart(8) + '%' + avg('day').toFixed(2).padStart(9));
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
