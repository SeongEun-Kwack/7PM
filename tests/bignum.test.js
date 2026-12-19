import { test } from 'node:test';
import assert from 'node:assert/strict';
import { format, suffix, BigNum, add, sub, mul, cmp, toNumber, THRESHOLD, isBig } from '../src/core/bignum.js';

test('10,000 미만은 쉼표 구분 정수', () => {
  assert.equal(format(0), '0');
  assert.equal(format(999), '999');
  assert.equal(format(1234), '1,234');
  assert.equal(format(9999), '9,999');
  assert.equal(format(-1234), '-1,234');
});

test('K/M/B/T 단위 전환과 유효숫자 자릿수', () => {
  assert.equal(format(12345), '12.3K');
  assert.equal(format(99999), '100K');
  assert.equal(format(1234000), '1.23M');
  assert.equal(format(1e9), '1.00B');
  assert.equal(format(1e12), '1.00T');
  assert.equal(format(-12345), '-12.3K');
});

test('반올림으로 1000이 되면 다음 단위로 올림', () => {
  assert.equal(format(999999), '1.00M');
  assert.equal(format(9999.6), '10.0K');
});

test('1e15 이상은 aa, ab ... 접미사', () => {
  assert.equal(format(1e15), '1.00aa');
  assert.equal(format(1.5e15), '1.50aa');
  assert.equal(format(1e18), '1.00ab');
  assert.equal(format(BigNum.from(1e18)), '1.00ab');
  assert.equal(suffix(5), 'aa');
  assert.equal(suffix(6), 'ab');
  assert.equal(suffix(5 + 26), 'ba');
});

test('접미사 소진 후에는 과학 표기', () => {
  assert.equal(format(new BigNum(1, 2100)), '1.00e2100');
  assert.equal(suffix(5 + 676), null);
});

test('±Infinity', () => {
  assert.equal(format(Infinity), '∞');
  assert.equal(format(-Infinity), '-∞');
});

// 실제 버그: NaN 이 '-∞' 로 표시됨 (x > 0 이 false 라서). 기대값은 '∞' 도 '-∞' 도 아닌 별도 표기여야 함
test.todo('format(NaN) 은 "-∞" 가 아니어야 한다 (bignum.js: Number.isFinite 분기)');

test('연산 결과가 1e15 미만이면 number 로 강등', () => {
  assert.equal(typeof add(1, 2), 'number');
  const big = mul(1e10, 1e10);
  assert.ok(isBig(big));
  const back = mul(big, 1e-18);
  assert.equal(typeof back, 'number');
  assert.ok(Math.abs(back - 100) < 1e-6);
});

test('add/sub/cmp/toNumber 기본 동작', () => {
  assert.equal(cmp(add(THRESHOLD, THRESHOLD), 1e15), 1);
  assert.equal(cmp(1, 2), -1);
  assert.equal(cmp(sub(1e20, 1e20), 0), 0);
  assert.equal(toNumber(new BigNum(1, 400)), Infinity);
  assert.equal(toNumber(new BigNum(2, 3)), 2000);
});
