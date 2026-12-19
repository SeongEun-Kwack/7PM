import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Run, HAND_KEEP, FINAL_DAY } from '../src/logic/run.js';
import { buildSide } from '../src/logic/stats.js';
import { CARDS } from './helpers.mjs';

const mkRun = (princessId = 'wealth', seed = 7) => new Run({ princessId, cards: CARDS, seed });
/** 손패를 지정 카드로 교체 */
const setHand = (r, ...ids) => { r.hand = ids.map((id) => r.newCard(id)); return r.hand; };
const give = (r, id) => { const c = r.newCard(id); r.hand.push(c); return c; };
/** 보드에 유닛을 직접 배치 */
const put = (r, defId, row, i, level = 1) => (r.board[row][i] = { uid: r.uid(), defId, level, buffAtk: 0, buffHp: 0, kw: {} });

test('startDay: 1일차 손패는 이월 1장 + 2장 드로우, 골드 수입', () => {
  const r = mkRun();
  const res = r.startDay();
  assert.equal(r.day, 1);
  assert.equal(r.hand.length, HAND_KEEP + 2);
  assert.equal(r.gold, res.income);
  assert.ok(r.rival && r.rival.board);
  assert.equal(r.canSpend, true);
  assert.equal(r.ready, false);
});

test('손패가 1장 이하가 되기 전에는 전투 준비 완료(ready)가 아님', () => {
  const r = mkRun(); r.startDay();
  while (r.hand.length > HAND_KEEP) {
    assert.equal(r.ready, false);
    assert.equal(r.discard(r.hand[0].uid), true);
  }
  assert.equal(r.ready, true);
  assert.equal(r.canSpend, false);
});

test('마지막 1장은 버리거나 쓸 수 없다', () => {
  const r = mkRun(); r.startDay();
  const [keep] = setHand(r, 'wealth_01');
  const gold = r.gold;
  assert.equal(r.discard(keep.uid), false);
  assert.equal(r.play(keep.uid, { row: 'F', i: 0 }), null);
  assert.equal(r.hand.length, 1);
  assert.equal(r.gold, gold);
});

test('버리기: 골드 +1, 기록에 남음, 통계 반영', () => {
  const r = mkRun(); r.startDay();
  const g = r.gold, c = r.hand[1];
  assert.equal(r.discard(c.uid), true);
  assert.equal(r.gold, g + 1);
  assert.equal(r.history.at(-1), c.defId);
  assert.equal(r.stats.discards, 1);
  assert.equal(r.discard(c.uid), false); // 이미 없는 카드
});

test('같은 카드를 겹치면 match 로 레벨업, 다른 카드면 replace', () => {
  const r = mkRun(); r.startDay();
  const [a, b, c] = setHand(r, 'wealth_01', 'wealth_01', 'wealth_02', 'wealth_01');
  assert.equal(r.play(a.uid, { row: 'F', i: 0 }).action, 'place');
  assert.equal(r.dropAction(c, { row: 'F', i: 0 }), 'replace');
  const res = r.play(b.uid, { row: 'F', i: 0 });
  assert.equal(res.action, 'match');
  assert.equal(r.board.F[0].level, 2);
});

test('건물은 전열에 놓을 수 없다', () => {
  const r = mkRun(); r.startDay();
  const [, b] = setHand(r, 'wealth_01', 'wealth_03', 'wealth_01');
  assert.equal(r.dropAction(b, { row: 'F', i: 0 }), null);
  assert.equal(r.dropAction(b, { row: 'B', i: 0 }), 'place');
});

test('되감기: 쓰거나 버린 최근 카드 최대 3종, 되감기 자신은 기록 제외', () => {
  const r = mkRun('wisdom'); r.startDay();
  const hand = [...setHand(r, 'wisdom_01', 'wisdom_01', 'wisdom_06', 'wisdom_02', 'wisdom_05', 'wisdom_07', 'wisdom_01')];
  const rw = hand[5];
  assert.ok(r.castBlock(rw)); // 기록이 없으면 사용 불가(토스트 사유 문자열)
  r.discard(hand[0].uid); r.discard(hand[1].uid); // wisdom_01 ×2
  r.discard(hand[2].uid); // 06
  r.discard(hand[3].uid); // 02
  assert.deepEqual(r.rewindOptions(), ['wisdom_02', 'wisdom_06', 'wisdom_01']);
  assert.equal(r.castBlock(rw), null);
  const res = r.play(rw.uid, { row: 'F', i: 0 });
  assert.equal(res.action, 'cast');
  assert.deepEqual(r.pendingRewind, ['wisdom_02', 'wisdom_06', 'wisdom_01']);
  assert.ok(!r.history.includes('wisdom_07'));
});

test('되감기 선택: 후보 밖은 거부, 후보면 Lv1 새 카드가 손패로', () => {
  const r = mkRun('wisdom'); r.startDay();
  setHand(r, 'wisdom_01', 'wisdom_02', 'wisdom_07', 'wisdom_05');
  r.discard(r.hand[0].uid);
  const rw = r.hand.find((c) => c.defId === 'wisdom_07');
  r.play(rw.uid, { row: 'F', i: 0 });
  assert.equal(r.chooseRewind('wisdom_06'), null);
  assert.ok(r.pendingRewind);
  const before = r.hand.length;
  const c = r.chooseRewind('wisdom_01');
  assert.equal(c.defId, 'wisdom_01');
  assert.equal(r.hand.length, before + 1);
  assert.equal(r.pendingRewind, null);
});

test('운명 뒤바꾸기: 적 카드는 내 보드의 영구 카드, 내 카드는 이번 적 보드로', () => {
  const r = mkRun('wickedness'); r.startDay();
  const mine = put(r, 'wickedness_01', 'F', 0, 2);
  const [, sw] = setHand(r, 'wickedness_01', 'wickedness_07', 'wickedness_02');
  // 적 보드를 직접 구성 (유닛 하나)
  const foeCard = { uid: r.uid(), defId: 'honor_01', level: 3, buffAtk: 0, buffHp: 0, kw: {} };
  r.rival.board = { F: [foeCard, null, null, null], B: [null, null, null] };
  const gold = r.gold;
  const res = r.swap(sw.uid, { row: 'F', i: 0 }, { row: 'F', i: 0 });
  assert.equal(res.action, 'swap');
  assert.equal(r.board.F[0], foeCard);
  assert.equal(r.board.F[0].level, 3);
  assert.equal(r.rival.board.F[0], mine);
  assert.equal(r.gold, gold); // 사악함 패시브엔 spellGold 없음
  // 영구: 다음 날에도 내 보드에 남아 있고, 새 적은 새로 생성된다
  r.startDay();
  assert.equal(r.board.F[0], foeCard);
  assert.notEqual(r.rival.board.F[0], mine);
});

test('운명 뒤바꾸기: 전열 건물 맞교환은 후열로 배치, 후열이 가득하면 불가', () => {
  const r = mkRun('wickedness'); r.startDay();
  put(r, 'wickedness_01', 'F', 0);
  setHand(r, 'wickedness_01', 'wickedness_07', 'wickedness_02');
  const bld = { uid: r.uid(), defId: 'honor_04', level: 1, buffAtk: 0, buffHp: 0, kw: {} };
  r.rival.board = { F: [null, null, null, null], B: [bld, null, null] };
  // 적 건물(후열) ↔ 내 전열 유닛: 건물은 내 후열로 온다
  const plan = r.swapPlan({ row: 'F', i: 0 }, { row: 'B', i: 0 });
  assert.equal(plan.ownTo.row, 'B');
  // 내 후열이 가득 차면 불가
  put(r, 'wickedness_03', 'B', 0); put(r, 'wickedness_03', 'B', 1); put(r, 'wickedness_03', 'B', 2);
  assert.equal(r.swapPlan({ row: 'F', i: 0 }, { row: 'B', i: 0 }), null);
});

test('장미 축복(buffFront): 전열 유닛 공격 영구 +2, 이후 전투 스탯과 다음 날에도 유지', () => {
  const r = mkRun('beauty'); r.startDay();
  put(r, 'beauty_01', 'F', 0); put(r, 'beauty_05', 'B', 0);
  const [, rose] = setHand(r, 'beauty_01', 'beauty_07', 'beauty_01');
  const base = buildSide(r.board, r.defs, { passive: r.passive, mods: r.mods })[0].atk;
  const res = r.play(rose.uid, null);
  assert.equal(res.action, 'cast');
  assert.equal(res.targets.length, 1);
  assert.equal(r.board.F[0].flatAtk, 2);
  assert.equal(r.board.B[0].flatAtk ?? 0, 0);
  const side = buildSide(r.board, r.defs, { passive: r.passive, mods: r.mods });
  assert.equal(side.find((u) => u.row === 'F').atk, base + 2);
  r.startDay();
  assert.equal(r.board.F[0].flatAtk, 2);
  // 전열 유닛이 없으면 사용 불가
  r.board.F[0] = null;
  assert.ok(r.castBlock(r.newCard('beauty_07')));
});

test('바람의 행진(buffSpeed): 보드 유닛 속도 영구 +1', () => {
  const r = mkRun('freedom'); r.startDay();
  put(r, 'freedom_01', 'F', 0); put(r, 'freedom_05', 'B', 1); put(r, 'freedom_03', 'B', 0); // 건물 제외
  const [, wind] = setHand(r, 'freedom_01', 'freedom_07', 'freedom_01');
  const before = buildSide(r.board, r.defs, { passive: r.passive, mods: r.mods }).map((u) => u.speed);
  const res = r.play(wind.uid, null);
  assert.equal(res.targets.length, 2);
  assert.equal(r.board.B[0].flatSpeed, undefined);
  const after = buildSide(r.board, r.defs, { passive: r.passive, mods: r.mods }).map((u) => u.speed);
  after.forEach((s, k) => assert.equal(s, before[k] + 1));
  r.startDay();
  assert.equal(r.board.F[0].flatSpeed, 1);
});

test('주문 사용 패시브(지혜): 주문마다 골드 +2', () => {
  const r = mkRun('wisdom'); r.startDay();
  const [, sp] = setHand(r, 'wisdom_01', 'wisdom_02', 'wisdom_01');
  const g = r.gold;
  const res = r.play(sp.uid, null); // 골드 +3 드로우 1
  assert.equal(r.gold, g + 3 + 2);
  assert.equal(res.bonusGold, 2);
});

test('보상 카드(takeReward): 손패와 드로우 풀에 모두 추가', () => {
  const r = mkRun(); r.startDay();
  const poolN = r.pool.length, handN = r.hand.length;
  const c = r.takeReward('honor_01');
  assert.equal(r.pool.length, poolN + 1);
  assert.equal(r.pool.at(-1), 'honor_01');
  assert.equal(r.hand.length, handN + 1);
  assert.equal(r.hand.at(-1), c);
});

test('다시 뽑기 비용은 날이 바뀌어도 누적 (2, 4, 6 …)', () => {
  const r = mkRun(); r.startDay();
  r.gold = 100;
  assert.equal(r.shopRerollCost(), 2);
  assert.ok(r.rerollShop([]));
  assert.equal(r.shopRerollCost(), 4);
  r.startDay(); r.startDay();
  assert.equal(r.shopRerollCost(), 4);
  r.gold = 100;
  r.rerollShop([]);
  assert.equal(r.gold, 100 - 4);
  assert.equal(r.shopRerollCost(), 6);
  // 보상 다시 뽑기는 별도 카운터
  assert.equal(r.rewardRerollCost(), 2);
  const three = r.rerollReward({ pool: r.pool.concat(['honor_01', 'honor_02', 'honor_03', 'honor_06']) });
  assert.equal(three.length, 3);
  assert.equal(r.rewardRerollCost(), 4);
});

test('골드 부족하면 다시 뽑기 null 이고 골드·카운터 불변', () => {
  const r = mkRun(); r.startDay();
  r.gold = 1;
  assert.equal(r.rerollShop([]), null);
  assert.equal(r.rerollReward({ pool: r.pool }), null);
  assert.equal(r.gold, 1);
  assert.equal(r.shopRerolls, 0);
});

test('상점 구매: 가격 상승, 풀+손패 추가, 골드 부족 시 null', () => {
  const r = mkRun(); r.startDay();
  r.gold = 4;
  assert.equal(r.shopPrice(), 4);
  assert.ok(r.buy('honor_01'));
  assert.equal(r.gold, 0);
  assert.equal(r.shopPrice(), 6);
  assert.equal(r.buy('honor_01'), null);
});

test('이벤트 칙령/축복 적용', () => {
  const r = mkRun(); r.startDay();
  const d = r.eventChoices('tea');
  assert.equal(d.length, 3);
  r.applyChoice({ apply: (x) => { x.mods.atkPct += 25; } });
  assert.equal(r.mods.atkPct, 25);
  const [hearts] = r.eventChoices('fairy');
  r.hearts = 3; r.applyChoice(hearts);
  assert.equal(r.hearts, 5);
});

test('같은 시드의 런은 동일한 전개 (결정성)', () => {
  const a = mkRun('honor', 99), b = mkRun('honor', 99);
  a.startDay(); b.startDay();
  assert.deepEqual(a.hand.map((c) => c.defId), b.hand.map((c) => c.defId));
  assert.deepEqual(a.rival.princessId, b.rival.princessId);
  const fa = a.fight(), fb = b.fight();
  assert.deepEqual(fa.events, fb.events);
});

test('최종일 승리: victory, 패배 시 하트 감소/최종일 패배는 종료', () => {
  const r = mkRun(); r.startDay();
  r.day = FINAL_DAY; r.rival = r.makeRival();
  assert.equal(r.rival.boss, true);
  const win = r.applyResult({ winner: 'A', stolen: [], survivors: { A: 1, B: 0 } });
  assert.equal(win.victory, true);
  const r2 = mkRun(); r2.startDay();
  r2.day = FINAL_DAY; r2.rival = r2.makeRival();
  const lose = r2.applyResult({ winner: 'B', stolen: [], survivors: { A: 0, B: 2 } });
  assert.equal(lose.over, true);
  assert.equal(r2.hearts, 5);
});

test('첫 승리 상대는 보조 공주로 풀에 합류', () => {
  const r = mkRun(); r.startDay();
  const n = r.pool.length;
  const out = r.applyResult({ winner: 'A', stolen: ['honor_01'], survivors: { A: 1, B: 0 } });
  assert.equal(out.assistant, r.rival.princessId);
  assert.ok(r.pool.length > n);
  assert.equal(out.rewards.length, 3);
  assert.equal(out.stolen.length, 1); // 포섭 카드는 손패로
});
