// 로직 퍼징: 무작위 조작으로 런을 끝까지 돌리며 불변식을 검사한다. 밸런스 측정이 아니다.
// 사용: node tests/fuzz.mjs [런 수=700] [시작 시드=1]   실패하면 시드와 공주를 찍는다 → node tests/fuzz.mjs 1 <시드> 로 재현
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Run, FINAL_DAY, HAND_KEEP, MIRROR } from '../src/logic/run.js';
import { RULES } from '../src/logic/combat.js';
import { PRINCESSES } from '../src/data/princesses.js';
import { mulberry32, pick } from '../src/core/rng.js';
import { format } from '../src/core/bignum.js';

const cards = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url)));
const [count = 700, first = 1] = process.argv.slice(2).map(Number);
const MAX_DAY = 60; // 엔들리스까지 들어가 큰 수치를 확인한다

const finite = (o, where) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}.${k} = ${v}`); };

function checkState(run) {
  const slots = [...run.board.F, ...run.board.B].filter(Boolean);
  const uids = [...run.hand, ...slots].map((c) => c.uid);
  assert.equal(new Set(uids).size, uids.length, 'uid 중복');
  for (const c of [...run.hand, ...slots]) assert.ok(run.defs[c.defId], `없는 카드 ${c.defId}`);
  for (const s of run.board.F) if (s) assert.notEqual(run.defs[s.defId].type, 'building', '전열에 건물');
  for (const s of slots) { assert.notEqual(run.defs[s.defId].type, 'spell', '보드에 주문'); finite(s, 'slot'); }
  assert.ok(run.gold >= 0 && Number.isFinite(run.gold), `골드 ${run.gold}`);
  assert.ok(Number.isInteger(run.hearts) && run.hearts >= 0, `하트 ${run.hearts}`);
  for (const id of run.pool) assert.ok(run.defs[id], `풀에 없는 카드 ${id}`);
}

function checkCombat({ A, B, events, end }) {
  const known = new Set([...A, ...B].map((u) => u.uid));
  const dead = new Set();
  for (const u of [...A, ...B]) { finite(u, 'unit'); assert.ok(u.hp > 0, '체력 0으로 시작'); }
  for (const e of events) {
    finite(e, e.type);
    const actor = e.id ?? (e.tower ? e.dst : e.src);
    if (actor != null) assert.ok(known.has(actor), `${e.type}: 모르는 카드 ${actor}`);
    if (e.type === 'attack') assert.ok(!dead.has(e.dst) && !dead.has(e.src), '죽은 카드가 공격에 참여');
    if (e.type === 'turn') assert.ok(e.actions >= 1 && e.actions <= RULES.maxActions, `행동 ${e.actions}`);
    if (e.type === 'death' || e.type === 'desert') { assert.ok(!dead.has(e.id), '두 번 죽음'); dead.add(e.id); }
    for (const k of ['dmg', 'hp', 'atk']) if (typeof e[k] === 'number') assert.ok(!/NaN|undefined/.test(format(e[k])), `format(${e[k]})`);
  }
  assert.equal(end.type, 'end');
  assert.equal(end.survivors.A + end.survivors.B + dead.size, A.length + B.length, '생존 + 사망 ≠ 전체');
}

function playRun(princessId, seed) {
  const rng = mulberry32(seed * 7919 + 17); // 조작용 난수 (런 시드와 분리)
  const mode = ['rotation', 'day', 'boss'][seed % 3]; // 그림자 공주 등장 방식을 모두 지난다
  const run = new Run({ princessId, cards, seed, mirror: { ...MIRROR, mode } });
  if (seed % 2) run.hearts = run.maxHearts = 1e6; // 절반은 죽지 않게 해서 엔들리스 후반까지 본다
  while (run.day < MAX_DAY) {
    const { event } = run.startDay();
    if (event === 'shop') {
      let shown = run.shopOffer();
      for (let k = 0; k < 4; k++) {
        if (rng() < 0.5) run.buy(pick(rng, shown)); else shown = run.rerollShop(shown) ?? shown;
      }
    } else if (event) run.applyChoice(pick(rng, run.eventChoices(event)));
    checkState(run);
    for (let guard = 0; !run.ready; guard++) {
      assert.ok(guard < 5000, '준비 단계가 끝나지 않음');
      if (run.hand.length < HAND_KEEP) break;
      const c = pick(rng, run.hand), def = run.def(c);
      if (rng() < 0.12) { assert.ok(run.discard(c.uid)); continue; }
      if (def.spell?.type === 'swap') {
        const pairs = run.castBlock(c) ? [] : run.swapPairs();
        if (pairs.length) { const q = pick(rng, pairs); assert.ok(run.swap(c.uid, q.own, q.foe)); } else run.discard(c.uid);
      } else {
        const refs = run.slots().map(({ row, i }) => ({ row, i })).concat(null).filter((r) => run.dropAction(c, r));
        if (!refs.length) { run.discard(c.uid); continue; }
        assert.ok(run.play(c.uid, pick(rng, refs)));
      }
      if (run.pendingDiscover) {
        if (rng() < 0.3) run.pendingDiscover = run.rerollReward({ pool: cards.map((x) => x.id), shown: run.pendingDiscover }) ?? run.pendingDiscover;
        run.chooseDiscover(pick(rng, run.pendingDiscover));
      }
      if (run.pendingRewind) assert.ok(run.chooseRewind(pick(rng, run.pendingRewind)));
      checkState(run);
    }
    const before = JSON.stringify(run.board);
    const fight = run.fight();
    checkCombat(fight);
    assert.equal(JSON.stringify(run.board), before, '전투가 보드를 바꿈');
    assert.deepEqual(run.fight().events, fight.events, '같은 시드인데 전투 결과가 다름');
    const r = run.applyResult(fight.end);
    if (r.victory || (r.over && run.day === FINAL_DAY && run.hearts > 0)) run.continueEndless();
    else if (r.over) break;
    if (r.rewards?.length) run.takeReward(pick(rng, r.rewards));
    checkState(run);
  }
  return run;
}

const t0 = Date.now();
let failed = 0, days = 0, deepest = 0, bestHit = 0;
for (let seed = first; seed < first + count; seed++) {
  const p = PRINCESSES[seed % PRINCESSES.length].id;
  try {
    const run = playRun(p, seed);
    days += run.day; deepest = Math.max(deepest, run.day); bestHit = Math.max(bestHit, run.stats.bestHit);
  } catch (e) {
    failed++;
    if (failed <= 5) console.error(`실패 seed=${seed} princess=${p}\n${e.stack}`);
  }
}
console.log(`런 ${count}개, ${days}일, 최장 ${deepest}일차, 최대 일격 ${format(bestHit)}, 실패 ${failed}개, ${Date.now() - t0}ms`);
process.exit(failed ? 1 : 0);
