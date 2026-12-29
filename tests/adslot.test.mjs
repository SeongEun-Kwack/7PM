import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRINCESSES } from '../src/data/princesses.js';

test('광고 칸에 일곱 공주의 문양이 모두 있다', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const have = [...html.matchAll(/data-emblem="(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(have, PRINCESSES.map((p) => p.emblem).sort());
});
