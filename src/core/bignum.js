// 숫자 표시. 게임 수치는 모두 JS number 이고(상한 약 1.8e308), 화면에는 format() 하나로만 쓴다.

/** 단위 접미사: 1=K 2=M 3=B 4=T 5=aa 6=ab ... */
function suffix(tier) {
  const fixed = ['', 'K', 'M', 'B', 'T'];
  if (tier < fixed.length) return fixed[tier];
  const idx = tier - fixed.length; // 0 → aa
  const A = 'abcdefghijklmnopqrstuvwxyz';
  return A[Math.floor(idx / 26)] + A[idx % 26];
}

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 유효 숫자 3자리 */
function fixed3(v) {
  const t = v.toFixed(2);
  if (parseFloat(t) >= 100) return v.toFixed(0);
  return parseFloat(t) >= 10 ? v.toFixed(1) : t;
}

/**
 * 표시용 포맷: 1,234 → 12.3K → 1.23M → B → T → aa, ab ...
 * (10,000 미만은 쉼표 구분 정수)
 * @param {number} x
 */
export function format(x) {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '-∞';
  const s = x < 0 ? '-' : '';
  const r = Math.abs(Math.round(x));
  if (r < 10000) return (r ? s : '') + group(r);
  // 가수 m(1~10)과 지수 e 로 나눈다
  let e = Math.floor(Math.log10(Math.abs(x)));
  let m = Math.abs(x) / 10 ** e;
  if (m >= 10) { m /= 10; e++; } else if (m < 1) { m *= 10; e--; }
  let tier = Math.floor(e / 3);
  const scaled = m * 10 ** (e - tier * 3);
  let str = fixed3(scaled);
  if (parseFloat(str) >= 1000) { tier++; str = fixed3(scaled / 1000); }
  return s + str + suffix(tier);
}
