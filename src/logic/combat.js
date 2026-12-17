// 전투 해석 (순수 함수, DOM/렌더링 없음). 같은 입력 + 같은 시드 → 같은 이벤트 배열.
// 입력 유닛: {uid, defId, row:'F'|'B', i, hp, maxHp, atk, loyalty, speed, kw:{...}, auraHeals?:[{src, amount}]}
//   포탑(kw.turret)은 후열 원거리 유닛처럼 속도 순서로 행동하고 가장 체력이 낮은 적을 쏜다. 충성도 면역(변절 없음).
//
// 이벤트
//  {type:'round', n, order:[uid]}                 라운드 시작 + 행동 순서(속도 내림차순)
//  {type:'move', id, row, i}                      후열 → 빈 전열로 전진
//  {type:'heal', src, dst, amount, hp, tower?}    tower=true: 치유탑(src=건물 uid, 전투 유닛 아님)
//  {type:'turn', id, actions, mult}               초침이 가리키는 행동 카드
//  {type:'attack', src, dst, dmg, hp, maxHp, blocked, duel}
//  {type:'curse', id, delta, atk}
//  {type:'loyalty', id, delta, loyalty, reason}   reason: 'seduce'|'morale'
//  {type:'defect', id, toSide, row, i, loyalty}
//  {type:'desert', id}
//  {type:'death', id, by}
//  {type:'buff', id, delta, atk}                  희생 등
//  {type:'end', winner, rounds, survivors:{A,B}, hp:{A,B}, stolen:[defId]}

/** 행동 횟수(상한 적용 전): 1 + floor(속도 / 5) + 신속. 카드 배지 표시에도 사용 */
export function actionCount(u) {
  return 1 + Math.floor(Math.max(0, u.speed) / RULES.speedPerAction) + (u.kw?.haste ? 1 : 0);
}

export const RULES = {
  maxRounds: 30,
  maxActions: 7,    // 초과분은 피해 배율로 전환
  speedPerAction: 5, // 고정 기준: 속도 5마다 행동 +1 (상대 구성과 무관)
  defectLoyalty: 1, // 변절 후 충성도
  morale: 1,        // 인접 아군 사망 시 충성도 감소
};

const other = (s) => (s === 'A' ? 'B' : 'A');
const lane = (u) => (u.row === 'F' ? u.i : u.i + 0.5);

/** 같은 편 두 칸이 인접한가 (후열 Bi ↔ 전열 Fi, F(i+1), 같은 줄 좌우) */
export function adjacent(a, b) {
  if (a.row === b.row) return Math.abs(a.i - b.i) === 1;
  const f = a.row === 'F' ? a : b, k = a.row === 'B' ? a : b;
  return k.i === f.i || k.i === f.i - 1;
}

/**
 * @param {any[]} inA 플레이어(A)
 * @param {any[]} inB 적(B)
 * @param {() => number} rng
 * @param {{healPct?:{A?:number,B?:number}}} [opts]
 */
export function resolveCombat(inA, inB, rng, opts = {}) {
  const mk = (u, side) => ({ ...u, kw: { ...(u.kw ?? {}) }, side, origSide: side,
    maxHp: u.maxHp ?? u.hp, shield: !!u.kw?.shield, alive: true });
  const all = [...inA.map((u) => mk(u, 'A')), ...inB.map((u) => mk(u, 'B'))];
  const ev = [];
  const stolen = { A: [], B: [] };
  const healPct = opts.healPct ?? {};

  const living = (side) => all.filter((u) => u.alive && u.side === side);
  const at = (side, row, i) => all.find((u) => u.alive && u.side === side && u.row === row && u.i === i);
  const canAct = (u) => u.alive && (u.row === 'F' || !!u.kw.ranged);
  const done = () => !living('A').length || !living('B').length;

  function loseLoyalty(t, x, reason) {
    if (!t.alive || t.kw.faith || t.kw.turret || x <= 0) return;
    t.loyalty -= x;
    ev.push({ type: 'loyalty', id: t.uid, delta: -x, loyalty: t.loyalty, reason });
    if (t.loyalty <= 0) defect(t, reason === 'seduce' ? lastAttacker : null);
  }

  function steal(by, t) {
    if (by?.kw.steal && t.origSide !== by.side) stolen[by.side].push(t.defId);
  }

  function defect(t, by) {
    const to = other(t.side);
    const free = [];
    for (const row of ['F', 'B']) {
      const n = row === 'F' ? 4 : 3;
      const idx = [...Array(n).keys()].filter((i) => !at(to, row, i))
        .sort((x, y) => Math.abs(x - lane(t)) - Math.abs(y - lane(t)));
      if (idx.length) { free.push({ row, i: idx[0] }); break; }
    }
    steal(by, t);
    if (!free.length) { // 갈 곳이 없으면 탈영
      t.alive = false;
      ev.push({ type: 'desert', id: t.uid });
      return;
    }
    Object.assign(t, { side: to, row: free[0].row, i: free[0].i, loyalty: RULES.defectLoyalty });
    ev.push({ type: 'defect', id: t.uid, toSide: to, row: t.row, i: t.i, loyalty: t.loyalty });
  }

  function kill(t, by) {
    t.alive = false;
    ev.push({ type: 'death', id: t.uid, by: by?.uid });
    steal(by, t);
    const allies = living(t.side);
    if (t.kw.sacrifice) {
      for (const a of allies) {
        a.atk += t.kw.sacrifice;
        ev.push({ type: 'buff', id: a.uid, delta: t.kw.sacrifice, atk: a.atk });
      }
    }
    // 사기 저하: 인접 아군 충성도 감소 (자유 키워드 면역)
    for (const a of allies) if (adjacent(a, t) && !a.kw.free) loseLoyalty(a, RULES.morale, 'morale');
  }

  function pickTarget(u) {
    const foes = living(other(u.side));
    if (!foes.length) return null;
    if (u.kw.free || u.kw.turret) return foes.reduce((m, e) => (e.hp < m.hp ? e : m));
    const front = foes.filter((e) => e.row === 'F');
    let pool = front.length ? front : foes;
    const guards = pool.filter((e) => e.kw.guard);
    if (guards.length) pool = guards;
    return pool.reduce((m, e) => (Math.abs(lane(e) - lane(u)) < Math.abs(lane(m) - lane(u)) ? e : m));
  }

  let lastAttacker = null;
  function strike(u, t, m) {
    lastAttacker = u;
    let dmg = (u.atk + (u.kw.valor ? Math.max(0, u.loyalty) : 0)) * m;
    const duel = !!u.kw.duel && u.row === 'F' && t.row === 'F' && t.i === u.i;
    if (duel) dmg *= 2;
    dmg = Math.max(0, Math.round(dmg));
    if (t.shield) {
      t.shield = false;
      ev.push({ type: 'attack', src: u.uid, dst: t.uid, dmg: 0, hp: t.hp, maxHp: t.maxHp, blocked: true, duel });
      return;
    }
    t.hp -= dmg;
    ev.push({ type: 'attack', src: u.uid, dst: t.uid, dmg, hp: t.hp, maxHp: t.maxHp, blocked: false, duel });
    if (t.hp <= 0) return kill(t, u);
    if (u.kw.curse && t.atk > 0) {
      const d = Math.min(t.atk, u.kw.curse);
      t.atk -= d;
      ev.push({ type: 'curse', id: t.uid, delta: -d, atk: t.atk });
    }
    if (u.kw.seduce) loseLoyalty(t, u.kw.seduce, 'seduce');
  }

  let rounds = 0;
  for (let n = 1; n <= RULES.maxRounds && !done(); n++) {
    rounds = n;
    // 1) 전진: 원거리 아닌 후열 유닛은 인접 전열이 비면 앞으로
    for (const u of all) {
      if (!u.alive || u.row !== 'B' || u.kw.ranged) continue;
      const fi = [u.i, u.i + 1].find((i) => !at(u.side, 'F', i));
      if (fi !== undefined) {
        u.row = 'F'; u.i = fi;
        ev.push({ type: 'move', id: u.uid, row: 'F', i: fi });
      }
    }
    // 2) 치유
    for (const u of all.filter((x) => x.alive && x.kw.heal)) {
      const hurt = living(u.side).filter((a) => a.hp < a.maxHp);
      if (!hurt.length) continue;
      const t = hurt.reduce((m, a) => (a.hp / a.maxHp < m.hp / m.maxHp ? a : m));
      const amount = Math.min(Math.round(u.kw.heal), t.maxHp - t.hp);
      t.hp += amount;
      ev.push({ type: 'heal', src: u.uid, dst: t.uid, amount, hp: t.hp });
    }
    // 치유탑: 인접 전열 아군 회복 (변절한 카드는 제외)
    for (const u of all.filter((x) => x.alive && x.auraHeals && x.side === x.origSide)) {
      for (const h of u.auraHeals) {
        const amount = Math.min(Math.round(h.amount), u.maxHp - u.hp);
        if (amount <= 0) continue;
        u.hp += amount;
        ev.push({ type: 'heal', src: h.src, dst: u.uid, amount, hp: u.hp, tower: true });
      }
    }
    for (const side of ['A', 'B']) {
      const p = healPct[side];
      if (!p) continue;
      for (const t of living(side).filter((a) => a.hp < a.maxHp)) {
        const amount = Math.min(Math.max(1, Math.round((t.maxHp * p) / 100)), t.maxHp - t.hp);
        t.hp += amount;
        ev.push({ type: 'heal', src: null, dst: t.uid, amount, hp: t.hp });
      }
    }
    // 3) 행동 순서: 속도 내림차순, 동속은 rng
    const order = all.filter(canAct).map((u) => ({ u, k: rng(), side: u.side }))
      .sort((a, b) => b.u.speed - a.u.speed || a.k - b.k);
    ev.push({ type: 'round', n, order: order.map((o) => o.u.uid) });

    for (const { u, side } of order) {
      if (done()) break;
      if (!canAct(u) || u.side !== side) continue; // 사망·변절한 카드는 행동 취소
      const raw = actionCount(u);
      const actions = Math.min(raw, RULES.maxActions);
      const m = raw > RULES.maxActions ? raw / RULES.maxActions : 1;
      ev.push({ type: 'turn', id: u.uid, actions, mult: m });
      for (let a = 0; a < actions; a++) {
        if (!u.alive || u.side !== side || done()) break;
        const t = pickTarget(u);
        if (!t) break;
        strike(u, t, m);
      }
    }
  }

  const hp = { A: 0, B: 0 };
  for (const u of all) if (u.alive) hp[u.side] += u.hp;
  const a = living('A').length, b = living('B').length;
  let winner = a && !b ? 'A' : b && !a ? 'B' : 'draw';
  if (a && b) winner = hp.A > hp.B ? 'A' : hp.B > hp.A ? 'B' : 'draw'; // 라운드 상한: HP 합 비교
  ev.push({ type: 'end', winner, rounds, survivors: { A: a, B: b }, hp, stolen: stolen.A });
  return ev;
}
