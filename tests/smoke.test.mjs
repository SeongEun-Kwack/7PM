// 인수인계용 최소 테스트. 원래의 단위 테스트·밸런스 시뮬(sim.js)은 사용자의 seven-princess-match.zip에 있다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Run, FINAL_DAY, HAND_KEEP, DRAW_PER_DAY } from '../src/logic/run.js';
import { actionCount } from '../src/logic/combat.js';
import { KEYWORDS } from '../src/data/keywords.js';

const url = (p) => new URL(`../${p}`, import.meta.url);
const raw = JSON.parse(readFileSync(url('src/data/cards.json')));
const cards = Array.isArray(raw) ? raw : raw.cards;

test('카드 49장, 공주당 7장, 이미지 존재', () => {
  assert.equal(cards.length, 49);
  const by = {};
  for (const c of cards) {
    by[c.princess] = (by[c.princess] ?? 0) + 1;
    assert.ok(existsSync(url(`assets/img/cards/${c.id}.png`)), c.id);
  }
  assert.deepEqual(new Set(Object.values(by)), new Set([7]));
});

test('확정 규칙 상수', () => {
  assert.equal(FINAL_DAY, 14);
  assert.equal(HAND_KEEP, 1);
  assert.equal(DRAW_PER_DAY, 3);
});

test('공격 횟수 = 1 + floor(속도/5) + 신속', () => {
  assert.equal(actionCount({ speed: 4, kw: {} }), 1);
  assert.equal(actionCount({ speed: 5, kw: {} }), 2);
  assert.equal(actionCount({ speed: 5, kw: { haste: 1 } }), 3);
});

test('모든 키워드에 새 아이콘이 있다', () => {
  for (const k of Object.keys(KEYWORDS)) assert.ok(existsSync(url(`design/icons/kw_${k}.svg`)), k);
});

// 카드를 버리기만 하며 하루씩 진행한다. 밸런스가 아니라 "멈추지 않고, 같은 시드면 같은 결과"를 본다.
function play(princessId, seed) {
  const run = new Run({ princessId, cards, seed });
  const log = [];
  for (let guard = 0; guard < 30; guard++) {
    run.startDay();
    const unit = run.hand.find((c) => run.def(c).type === 'unit');
    const free = run.board.F.findIndex((s) => !s);
    if (unit && free >= 0 && run.canSpend) run.play(unit.uid, { row: 'F', i: free });
    while (!run.ready) assert.ok(run.discard(run.hand[0].uid));
    const { end } = run.fight();
    const r = run.applyResult(end);
    log.push(`${run.day}:${end.winner}:${run.hearts}`);
    if (r.over || r.victory) return log.join(' ');
  }
  throw new Error('런이 끝나지 않음');
}

test('공주 7명 모두 런이 끝까지 진행되고 결과가 재현된다', () => {
  for (const id of new Set(cards.map((c) => c.princess))) assert.equal(play(id, 42), play(id, 42));
});
