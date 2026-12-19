// 무한 수치 지원: 1e15 미만은 JS number, 그 이상은 BigNum(가수/지수)로 자동 승격.
// Num = number | BigNum. 모든 연산은 결과가 작아지면 다시 number로 강등한다.

export const THRESHOLD = 1e15;

export class BigNum {
  /** 값 = m * 10^e, 1 <= |m| < 10 (정규화 상태) */
  constructor(m, e) {
    this.m = m;
    this.e = e;
  }
  /** number → BigNum (정규화) */
  static from(x) {
    if (x instanceof BigNum) return x;
    if (x === 0 || !Number.isFinite(x)) return new BigNum(0, 0);
    const e = Math.floor(Math.log10(Math.abs(x)));
    let m = x / Math.pow(10, e);
    let ee = e;
    if (Math.abs(m) >= 10) { m /= 10; ee++; } else if (Math.abs(m) < 1) { m *= 10; ee--; }
    return new BigNum(m, ee);
  }
  toString() { return `${this.m}e${this.e}`; }
}

export const isBig = (x) => x instanceof BigNum;

/** BigNum 정규화 후 가능하면 number로 강등 */
function norm(m, e) {
  if (m === 0 || !Number.isFinite(m)) return 0;
  while (Math.abs(m) >= 10) { m /= 10; e++; }
  while (Math.abs(m) < 1) { m *= 10; e--; }
  if (e < 15) {
    const v = m * Math.pow(10, e);
    if (Math.abs(v) < THRESHOLD) return v;
  }
  return new BigNum(m, e);
}

export const neg = (a) => (isBig(a) ? new BigNum(-a.m, a.e) : -a);
export const abs = (a) => (isBig(a) ? new BigNum(Math.abs(a.m), a.e) : Math.abs(a));
export const sign = (a) => Math.sign(isBig(a) ? a.m : a);

export function add(a, b) {
  if (!isBig(a) && !isBig(b)) {
    const r = a + b;
    if (Math.abs(r) < THRESHOLD) return r;
  }
  const A = BigNum.from(a), B = BigNum.from(b);
  if (A.m === 0) return norm(B.m, B.e);
  if (B.m === 0) return norm(A.m, A.e);
  const d = A.e - B.e;
  if (d > 17) return norm(A.m, A.e);   // 정밀도 밖: 작은 쪽 무시
  if (d < -17) return norm(B.m, B.e);
  if (d >= 0) return norm(A.m + B.m * Math.pow(10, -d), A.e);
  return norm(B.m + A.m * Math.pow(10, d), B.e);
}

export const sub = (a, b) => add(a, neg(b));

export function mul(a, b) {
  if (!isBig(a) && !isBig(b)) {
    const r = a * b;
    if (Math.abs(r) < THRESHOLD) return r;
  }
  const A = BigNum.from(a), B = BigNum.from(b);
  return norm(A.m * B.m, A.e + B.e);
}

/** 비교: a<b → -1, a==b → 0, a>b → 1 */
export function cmp(a, b) {
  if (!isBig(a) && !isBig(b)) return a < b ? -1 : a > b ? 1 : 0;
  const A = BigNum.from(a), B = BigNum.from(b);
  const sa = Math.sign(A.m), sb = Math.sign(B.m);
  if (sa !== sb) return sa < sb ? -1 : 1;
  if (sa === 0) return 0;
  let r;
  if (A.e !== B.e) r = A.e < B.e ? -1 : 1;
  else r = A.m < B.m ? -1 : A.m > B.m ? 1 : 0;
  return sa > 0 ? r : -r;
}

export const eq = (a, b) => cmp(a, b) === 0;
export const lt = (a, b) => cmp(a, b) < 0;
export const lte = (a, b) => cmp(a, b) <= 0;
export const gt = (a, b) => cmp(a, b) > 0;
export const gte = (a, b) => cmp(a, b) >= 0;
export const max = (a, b) => (cmp(a, b) >= 0 ? a : b);
export const min = (a, b) => (cmp(a, b) <= 0 ? a : b);

/** number로 변환 (너무 크면 Infinity) */
export function toNumber(a) {
  if (!isBig(a)) return a;
  if (a.e > 308) return a.m > 0 ? Infinity : -Infinity;
  return a.m * Math.pow(10, a.e);
}

/** 단위 접미사: 1=K 2=M 3=B 4=T 5=aa 6=ab ... */
export function suffix(tier) {
  const fixed = ['', 'K', 'M', 'B', 'T'];
  if (tier < fixed.length) return fixed[tier];
  const idx = tier - fixed.length; // 0 → aa
  if (idx >= 676) return null;
  const A = 'abcdefghijklmnopqrstuvwxyz';
  return A[Math.floor(idx / 26)] + A[idx % 26];
}

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * 표시용 포맷: 1,234 → 12.3K → 1.23M → B → T → aa, ab ...
 * (10,000 미만은 쉼표 구분 정수)
 */
export function format(x) {
  if (!isBig(x)) {
    if (!Number.isFinite(x)) return x > 0 ? '∞' : '-∞';
    const r = Math.round(x);
    if (Math.abs(r) < 10000) return (r < 0 ? '-' : '') + group(Math.abs(r));
  }
  const B = BigNum.from(x);
  const s = B.m < 0 ? '-' : '';
  let tier = Math.floor(B.e / 3);
  let scaled = Math.abs(B.m) * Math.pow(10, B.e - tier * 3);
  const fmt = (v) => {
    let t = v.toFixed(2);
    if (parseFloat(t) >= 100) t = v.toFixed(0);
    else if (parseFloat(t) >= 10) t = v.toFixed(1);
    return t;
  };
  let str = fmt(scaled);
  if (parseFloat(str) >= 1000) { tier++; scaled /= 1000; str = fmt(scaled); }
  const suf = suffix(tier);
  if (suf === null) return `${s}${Math.abs(B.m).toFixed(2)}e${B.e}`;
  return s + str + suf;
}
