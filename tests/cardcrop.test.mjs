// 카드 그림 범위: 모든 카드가 측정돼 있고, 원본이 바뀌면 다시 재야 한다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARD_CROP, NORMALIZE, cropRect } from '../src/assets/cardCrop.js';

const cards = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url), 'utf8'));
/** PNG 머리글에서 크기 읽기 */
const sizeOf = (id) => { const b = readFileSync(new URL(`../assets/img/cards/${id}.png`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('카드 49장 모두 범위가 있고, 원본 비율과 상관없이 표준 비율로 자른다', () => {
  assert.deepEqual(Object.keys(CARD_CROP).sort(), cards.map((c) => c.id).sort());
  const [w, h] = NORMALIZE.card;
  for (const c of cards) {
    const [iw, ih] = sizeOf(c.id), r = cropRect(`card:${c.id}`, iw, ih);
    assert.ok(Math.abs(r.w / r.h - w / h) < 1e-6, c.id);
    assert.ok(r.w > iw * 0.7 && r.w < iw * 1.5, `${c.id}: 지나친 확대나 축소`);
  }
});

test('초상은 가운데를 자른다', () => {
  const r = cropRect('portrait:honor', 938, 1056);
  assert.ok(Math.abs(r.x * 2 + r.w - 938) < 1e-6 && Math.abs(r.y * 2 + r.h - 1056) < 1e-6);
});
