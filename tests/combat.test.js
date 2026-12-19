import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombat, actionCount, RULES } from '../src/logic/combat.js';
import { mulberry32 } from '../src/core/rng.js';

let n = 0;
const U = (o = {}) => ({ uid: ++n, defId: 'x', row: 'F', i: 0, hp: 10, atk: 2, loyalty: 99, speed: 0, kw: {}, ...o });
const run = (A, B, seed = 1, opts) => resolveCombat(A, B, mulberry32(seed), opts);
const ofType = (ev, t) => ev.filter((e) => e.type === t);
const end = (ev) => ev.at(-1);

test('actionCount: 1 + 속도/5 + 신속', () => {
  assert.equal(actionCount({ speed: 0, kw: {} }), 1);
  assert.equal(actionCount({ speed: 4, kw: {} }), 1);
  assert.equal(actionCount({ speed: 5, kw: {} }), 2);
  assert.equal(actionCount({ speed: 12, kw: { haste: 1 } }), 4);
});

test('행동 순서: 속도 내림차순', () => {
  const a = U({ speed: 1, i: 0 }), b = U({ speed: 9, i: 1 }), c = U({ speed: 4, i: 2 });
  const foe = U({ hp: 999, atk: 0, i: 0 });
  const ev = run([a, b, c], [foe]);
  const order = ev.find((e) => e.type === 'round').order;
  assert.ok(order.indexOf(b.uid) < order.indexOf(c.uid));
  assert.ok(order.indexOf(c.uid) < order.indexOf(a.uid));
});

test('행동 상한 7회, 초과분은 피해 배율', () => {
  // speed 50 → raw 11 행동: 7회 × 배율 11/7
  const fast = U({ speed: 50, atk: 7, hp: 1000 });
  const foe = U({ hp: 100000, atk: 0, i: 0 });
  const ev = run([fast], [foe]);
  const turn = ofType(ev, 'turn').find((e) => e.id === fast.uid);
  assert.equal(turn.actions, RULES.maxActions);
  assert.ok(Math.abs(turn.mult - 11 / 7) < 1e-9);
  const hits = ofType(ev, 'attack').filter((e) => e.src === fast.uid).slice(0, 7);
  assert.equal(hits.length, 7);
  for (const h of hits) assert.equal(h.dmg, Math.round(7 * 11 / 7)); // = 11
  // 상한 이하(속도 30 → 7회)는 배율 1
  const f2 = U({ speed: 30, atk: 5, hp: 1000 });
  const t2 = ofType(run([f2], [U({ hp: 1e5, atk: 0 })]), 'turn').find((e) => e.id === f2.uid);
  assert.equal(t2.actions, 7);
  assert.equal(t2.mult, 1);
});

test('수호(guard)가 있으면 전열의 다른 적보다 우선 타깃', () => {
  const atk = U({ atk: 1, hp: 50 });
  const plain = U({ i: 0, hp: 100, atk: 0 });
  const guard = U({ i: 3, hp: 100, atk: 0, kw: { guard: 1 } }); // 더 먼 레인이어도 수호가 우선
  const ev = run([atk], [plain, guard]);
  const first = ofType(ev, 'attack').find((e) => e.src === atk.uid);
  assert.equal(first.dst, guard.uid);
});

test('수호는 후열에 숨은 적이 있어도 전열이 있으면 전열만 노린다', () => {
  const atk = U({ atk: 1, hp: 50 });
  const front = U({ i: 0, hp: 100, atk: 0 });
  const backGuard = U({ row: 'B', i: 0, hp: 100, atk: 0, kw: { guard: 1, ranged: 1 } });
  const ev = run([atk], [front, backGuard]);
  assert.equal(ofType(ev, 'attack').find((e) => e.src === atk.uid).dst, front.uid);
});

test('충성도 0 이하가 되면 변절(상대 편으로)', () => {
  const seducer = U({ atk: 1, hp: 50, kw: { seduce: 5 } });
  const target = U({ hp: 100, atk: 0, loyalty: 3 });
  const ev = run([seducer], [target]);
  const d = ofType(ev, 'defect')[0];
  assert.ok(d);
  assert.equal(d.id, target.uid);
  assert.equal(d.toSide, 'A');
  assert.equal(d.loyalty, RULES.defectLoyalty);
});

test('신앙(faith)·포탑은 충성도 면역', () => {
  const seducer = U({ atk: 1, hp: 50, kw: { seduce: 5 } });
  const faith = U({ hp: 100, atk: 0, loyalty: 1, kw: { faith: 1 } });
  const ev = run([seducer], [faith]);
  assert.equal(ofType(ev, 'loyalty').length, 0);
  assert.equal(ofType(ev, 'defect').length, 0);
});

test('아군 사망 시 인접 아군 충성도 감소(사기 저하)', () => {
  const killer = U({ atk: 100, hp: 50 });
  const dies = U({ i: 0, hp: 1, atk: 0 });
  const neighbour = U({ i: 1, hp: 100, atk: 0, loyalty: 5 });
  const ev = run([killer], [dies, neighbour]);
  const l = ofType(ev, 'loyalty').find((e) => e.id === neighbour.uid);
  assert.ok(l);
  assert.equal(l.reason, 'morale');
  assert.equal(l.delta, -RULES.morale);
});

test('치유: 가장 비율이 낮은 아군을 최대 체력까지만 회복', () => {
  const healer = U({ i: 1, hp: 20, atk: 0, kw: { heal: 100 } });
  const hurt = U({ i: 0, hp: 3, maxHp: 10, atk: 0 });
  const foe = U({ hp: 1000, atk: 0, i: 3 });
  const ev = run([healer, hurt], [foe]);
  const h = ofType(ev, 'heal')[0];
  assert.equal(h.dst, hurt.uid);
  assert.equal(h.amount, 7);
  assert.equal(h.hp, 10);
  for (const e of ofType(ev, 'heal')) assert.ok(e.hp <= 20);
});

test('치유탑(auraHeals)도 최대 체력을 넘기지 못한다', () => {
  const u = U({ hp: 8, maxHp: 10, atk: 0, auraHeals: [{ src: 777, amount: 50 }] });
  const ev = run([u], [U({ hp: 1000, atk: 0 })]);
  const heals = ofType(ev, 'heal').filter((e) => e.tower);
  assert.equal(heals.length, 1); // 첫 회복 후 가득 차서 더는 없음
  assert.equal(heals[0].amount, 2);
  assert.equal(heals[0].hp, 10);
});

test('roundHealPct: 라운드마다 최대체력 비율 회복, 초과 불가', () => {
  const u = U({ hp: 5, maxHp: 10, atk: 0 });
  const ev = run([u], [U({ hp: 1000, atk: 0 })], 1, { healPct: { A: 30 } });
  const h = ofType(ev, 'heal').filter((e) => e.src === null && e.dst === u.uid);
  assert.equal(h[0].amount, 3);
  assert.ok(h.every((e) => e.hp <= 10));
});

test('보호막(shield): 첫 타격을 무효화하고 해제', () => {
  const atk = U({ atk: 5, hp: 50 });
  const sh = U({ hp: 100, atk: 0, kw: { shield: 1 } });
  const ev = run([atk], [sh]);
  const [a1, a2] = ofType(ev, 'attack').filter((e) => e.src === atk.uid);
  assert.equal(a1.blocked, true);
  assert.equal(a1.dmg, 0);
  assert.equal(a2.blocked, false);
  assert.equal(a2.dmg, 5);
});

test('포탑/자유 키워드는 체력이 가장 낮은 적을 노린다', () => {
  const turret = U({ row: 'B', i: 0, atk: 1, hp: 20, kw: { turret: 1, ranged: 1 } });
  const tough = U({ i: 0, hp: 100, atk: 0 });
  const weak = U({ i: 3, hp: 5, atk: 0 });
  const ev = run([turret], [tough, weak]);
  assert.equal(ofType(ev, 'attack').find((e) => e.src === turret.uid).dst, weak.uid);
});

test('포탑은 충성도 감소 이벤트가 없다', () => {
  const seducer = U({ atk: 1, hp: 50, kw: { seduce: 5 } });
  const t = U({ row: 'B', i: 0, hp: 100, atk: 0, loyalty: 1, kw: { turret: 1, ranged: 1 } });
  const front = U({ i: 0, hp: 100, atk: 0 });
  const ev = run([seducer], [front, t]);
  assert.equal(ofType(ev, 'loyalty').filter((e) => e.id === t.uid).length, 0);
});

test('전투는 입력의 복사본에서 진행 (입력 보드 불변)', () => {
  const A = [U({ atk: 9, hp: 30, speed: 3 }), U({ i: 1, atk: 4, hp: 20 })];
  const B = [U({ atk: 3, hp: 25, kw: { shield: 1 } }), U({ i: 2, atk: 1, hp: 8 })];
  const snap = JSON.stringify([A, B]);
  const ev = run(A, B);
  assert.ok(ofType(ev, 'attack').length > 0);
  assert.equal(JSON.stringify([A, B]), snap);
});

test('같은 시드 → 같은 이벤트, 다른 시드는 달라질 수 있음(동속 순서)', () => {
  const mk = () => [
    [U({ uid: 1, speed: 2, atk: 3 }), U({ uid: 2, i: 1, speed: 2, atk: 3 }), U({ uid: 3, i: 2, speed: 2, atk: 3 })],
    [U({ uid: 4, speed: 2, atk: 3 }), U({ uid: 5, i: 1, speed: 2, atk: 3 }), U({ uid: 6, i: 2, speed: 2, atk: 3 })],
  ];
  const [a1, b1] = mk(), [a2, b2] = mk();
  assert.deepEqual(run(a1, b1, 42), run(a2, b2, 42));
  const orders = new Set();
  for (let s = 1; s <= 20; s++) { const [x, y] = mk(); orders.add(run(x, y, s).find((e) => e.type === 'round').order.join()); }
  assert.ok(orders.size > 1);
});

test('종료 이벤트: 승자와 생존자 집계', () => {
  const ev = run([U({ atk: 50, hp: 50 })], [U({ atk: 0, hp: 10 })]);
  const e = end(ev);
  assert.equal(e.type, 'end');
  assert.equal(e.winner, 'A');
  assert.deepEqual(e.survivors, { A: 1, B: 0 });
});

test('라운드 상한(30) 도달 시 남은 HP 합으로 승부', () => {
  const ev = run([U({ atk: 0, hp: 10 })], [U({ atk: 0, hp: 20 })]);
  const e = end(ev);
  assert.equal(e.rounds, RULES.maxRounds);
  assert.equal(e.winner, 'B');
});
