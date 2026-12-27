// 인수인계용 최소 테스트. 원래의 단위 테스트·밸런스 시뮬(sim.js)은 사용자의 seven-princess-match.zip에 있다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Run, FINAL_DAY, HAND_KEEP, DRAW_PER_DAY } from '../src/logic/run.js';
import { actionCount } from '../src/logic/combat.js';
import { KEYWORDS } from '../src/data/keywords.js';
import { format } from '../src/core/bignum.js';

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

test('format(): 12.3K, 1.23M, 아주 큰 수', () => {
  const cases = [[0, '0'], [-0.4, '0'], [999, '999'], [1234, '1,234'], [9999, '9,999'], [12345, '12.3K'], [-12345, '-12.3K'], [999999, '1.00M'], [1.234e6, '1.23M'], [5e9, '5.00B'], [2e12, '2.00T'], [1e15, '1.00aa'], [Infinity, '∞']];
  for (const [x, want] of cases) assert.equal(format(x), want, String(x));
});

test('manifest: present 목록의 파일이 모두 있고, 등록되지 않은 이미지가 없다', () => {
  const m = JSON.parse(readFileSync(url('assets/manifest.json')));
  for (const k of m.present) assert.ok(existsSync(url(m.basePath + m.keys[k])), k);
  const listed = new Set(Object.values(m.keys));
  const files = readdirSync(url(m.basePath), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => relative(fileURLToPath(url(m.basePath)), join(f.parentPath, f.name)).replaceAll('\\', '/'));
  assert.deepEqual(files.filter((f) => !listed.has(f)), []);
});

test('최고 기록: 저장한 값을 그대로 읽는다', async () => {
  const mem = {};
  globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const { loadRecord, saveRecord } = await import('../src/core/record.js');
  const run = (day, bestHit) => ({ day, princess: { id: 'honor' }, stats: { bestHit } });
  assert.deepEqual(loadRecord(), {});
  saveRecord(run(14, 50), true);
  saveRecord(run(5, 9));
  assert.deepEqual(loadRecord(), { bestDay: 14, byPrincess: { honor: { wins: 1, bestDay: 14 } }, victories: 1, bestHit: 50 });
  delete globalThis.localStorage;
});

test('하트 손실: H안은 살아남은 적의 절반(올림), 최소 1', async () => {
  const { heartLoss } = await import('../src/logic/run.js');
  assert.deepEqual([0, 1, 2, 3, 7].map((n) => heartLoss(n)), [1, 1, 1, 2, 4]);
  assert.deepEqual([0, 1, 2, 3, 7].map((n) => heartLoss(n, 'full')), [1, 1, 2, 3, 7]);
});
