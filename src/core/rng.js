// 시드 기반 난수 (mulberry32). 같은 시드 → 같은 전투 결과(리플레이/테스트용)

/** 문자열 → 32비트 시드 */
export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h >>> 0) || 1;
}

/**
 * mulberry32 생성기
 * @param {number|string} seed
 * @returns {() => number} [0,1) 난수 함수
 */
export function mulberry32(seed) {
  let a = (typeof seed === 'string' ? hashSeed(seed) : seed) >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** [min, max] 정수 */
export const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
/** 배열에서 하나 선택 */
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
/** Fisher-Yates 셔플 (복사본 반환) */
export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
