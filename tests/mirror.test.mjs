// 그림자 공주(미러전) 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Run, FINAL_DAY, MIRROR } from '../src/logic/run.js';
import { PRINCESSES } from '../src/data/princesses.js';

const raw = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url)));
const cards = Array.isArray(raw) ? raw : raw.cards;

/** days 일차까지의 도전자 목록 (전투 없이) */
function rivals(princessId, seed, mirror, days = FINAL_DAY) {
  const run = new Run({ princessId, cards, seed, mirror });
  return Array.from({ length: days }, () => (run.startDay(), run.rival));
}
const eachRun = (fn) => { for (const p of PRINCESSES) for (let seed = 1; seed <= 20; seed++) fn(p.id, seed); };

test('순환: 1일차에는 없고 2~13일차에 나온다. 보스는 그대로', () => {
  eachRun((id, seed) => {
    const list = rivals(id, seed, MIRROR);
    const at = list.flatMap((r, i) => (r.mirror ? [i + 1] : []));
    assert.ok(at.length >= 1 && at.every((d) => d >= MIRROR.from && d < FINAL_DAY), `${id}/${seed}: ${at}`);
    assert.equal(list.at(-1).princessId, 'midnight');
    for (let i = 1; i < list.length; i++) assert.notEqual(list[i].princessId, list[i - 1].princessId);
  });
});

test('정해진 날 / 보스 대체 / 끄기', () => {
  const days = (mode) => rivals('honor', 7, { ...MIRROR, mode }).flatMap((r, i) => (r.mirror ? [i + 1] : []));
  assert.deepEqual(days('day'), [MIRROR.day]);
  assert.deepEqual(days('boss'), [FINAL_DAY]);
  assert.deepEqual(days('off'), []);
});

test('미러전 상대는 내 공주의 카드 풀만 쓴다', () => {
  const run = new Run({ princessId: 'beauty', cards, seed: 3, mirror: { ...MIRROR, mode: 'boss' } });
  run.day = FINAL_DAY - 1;
  run.startDay();
  const { rival } = run;
  assert.equal(rival.boss, true);
  for (const s of [...rival.board.F, ...rival.board.B].filter(Boolean)) assert.equal(run.defs[s.defId].princess, 'beauty');
});

test('미러전 승리는 보조 공주·포섭한 공주로 치지 않는다', () => {
  const run = new Run({ princessId: 'wealth', cards, seed: 1, mirror: { ...MIRROR, mode: 'day', day: 1 } });
  run.startDay();
  const size = run.pool.length;
  const out = run.applyResult({ winner: 'A', survivors: { A: 1, B: 0 } });
  assert.equal(out.assistant, null);
  assert.equal(run.pool.length, size);
  assert.deepEqual(run.defeated, []);
  assert.equal(run.mirrorBeaten, true);
  assert.equal(out.rewards.length, 3);
});
