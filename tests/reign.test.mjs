// 집권 모드 규칙: 레갈리아, 반란, 재위 날짜
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Run, FINAL_DAY, reignDate } from '../src/logic/run.js';
import { REGALIA, CROWN_JEWEL, GOLD_TREASURY, vassalRing } from '../src/data/regalia.js';
import { PRINCESSES, PRINCESS_BY_ID } from '../src/data/princesses.js';
import { enemyPlan } from '../src/logic/enemy.js';

const cards = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url)));
const byId = Object.fromEntries(REGALIA.map((g) => [g.id, g]));
const make = (princessId = 'wealth', seed = 1) => new Run({ princessId, cards, seed });
/** 재위 n일째 아침까지 (전투 없이) */
function reignTo(run, n) {
  run.day = FINAL_DAY;
  run.continueEndless();
  return Array.from({ length: n }, () => (run.startDay(), run.rival));
}
const win = { winner: 'A', survivors: { A: 1, B: 0 } };

test('재위 날짜: 7일 = 1년', () => {
  assert.deepEqual(reignDate(FINAL_DAY + 1), { n: 1, year: 1, dayInYear: 1 });
  assert.deepEqual(reignDate(FINAL_DAY + 7), { n: 7, year: 1, dayInYear: 7 });
  assert.deepEqual(reignDate(FINAL_DAY + 8), { n: 8, year: 2, dayInYear: 1 });
});

test('레갈리아 효과는 중첩되고 상한이 없다', () => {
  const run = make('honor');
  const draw = run.drawCount(), income = run.income();
  for (const id of ['scepter', 'scepter', 'mantle', 'treasury', 'clockcrown', 'oath']) run.takeRegalia(byId[id]);
  run.takeRegalia(CROWN_JEWEL);
  run.takeRegalia(GOLD_TREASURY);
  assert.deepEqual(run.mods, { atkPct: 90, hpPct: 75, loyPct: 60, speedAdd: 1, goldPerDay: 14, drawPerDay: 0 });
  assert.equal(run.drawCount(), draw);
  assert.equal(run.income(), income + 14);
  assert.equal(run.regalia.length, 8);
});

test('옥새는 하트가 모자랄 때만 나오고 최대치까지 회복한다', () => {
  const run = make();
  for (let k = 0; k < 50; k++) assert.ok(!run.regaliaChoices().some((c) => c.id === 'seal'));
  run.hearts = run.maxHearts - 1;
  assert.ok(Array.from({ length: 50 }, () => run.regaliaChoices()).flat().some((c) => c.id === 'seal'));
  run.takeRegalia(byId.seal);
  assert.equal(run.hearts, run.maxHearts);
});

test('가신의 반지: 패시브가 합쳐지고 공주 데이터는 그대로', () => {
  const before = JSON.stringify(PRINCESSES);
  const run = make('wickedness');
  for (const id of ['wealth', 'beauty']) run.takeRegalia(vassalRing(id));
  assert.deepEqual(run.passive, { grant: { curse: 1, seduce: 1 }, atkPct: 20, goldPerDay: 2 });
  run.passive.grant.curse = 99;
  assert.equal(JSON.stringify(PRINCESSES), before);
});

test('재위 7, 14일째는 찬탈자: 7장, 이긴 공주 중에서, 나는 아니다', () => {
  for (const { id } of PRINCESSES) {
    const run = make(id, 5);
    const foe = PRINCESSES.find((p) => p.id !== id).id;
    run.defeated = [foe];
    const list = reignTo(run, 14);
    list.forEach((r, k) => assert.equal(!!r.usurper, k === 6 || k === 13, `${id} ${k + 1}일`));
    for (const r of [list[6], list[13]]) {
      assert.equal(r.princessId, foe);
      assert.equal([...r.board.F, ...r.board.B].filter(Boolean).length, enemyPlan(FINAL_DAY + 7, true).n);
    }
  }
  const lone = reignTo(make('honor'), 7).at(-1); // 이긴 공주가 없어도 나오고, 나 자신은 아니다
  assert.ok(lone.usurper && lone.princessId !== 'honor');
});

test('반란: 지면 하트 최소 2, 이기면 왕관의 보물', () => {
  const run = make('wealth', 3);
  reignTo(run, 7);
  assert.equal(run.applyResult({ winner: 'B', survivors: { A: 0, B: 1 } }).heartsLost, 2);
  const usurper = run.rival.princessId;
  assert.equal(run.applyResult(win).regalia, 'rebellion');
  const rewards = run.rebellionRewards(usurper);
  assert.deepEqual(rewards.map((c) => c.id), ['ring', 'crownjewel', 'goldtreasury']);
  assert.ok(rewards[0].desc.includes(PRINCESS_BY_ID[usurper].passiveText));
  run.takeRegalia(rewards[0]);
  const again = run.rebellionRewards(usurper); // 이미 얻은 패시브 → 일반 레갈리아
  assert.equal(again.length, 3);
  assert.ok(!again.some((c) => c.id === 'ring'));
});

test('레갈리아는 집권 모드의 승리에만 주어진다', () => {
  const run = make();
  run.startDay();
  assert.equal(run.applyResult(win).regalia, null);
  reignTo(run, 1);
  assert.equal(run.applyResult(win).regalia, 'common');
});

test('반란이 없는 날은 같은 시드의 도전자가 집권 여부와 무관하게 같다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const a = make('beauty', seed), b = make('beauty', seed);
    a.day = b.day = FINAL_DAY;
    a.continueEndless();
    for (let n = 1; n < 7; n++) {
      a.startDay(); b.startDay();
      assert.deepEqual(a.rival, b.rival, `seed ${seed} 재위 ${n}일`);
    }
  }
});
