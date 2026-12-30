// 아주 작은 트윈 헬퍼 (외부 라이브러리 없음). 모든 함수는 Promise 반환
import { Ticker } from 'pixi.js';

const DEBUG = typeof location !== 'undefined' && /[?&]debug=1/.test(location.search);

/** 전역 애니메이션 배속. base = ?fast=1 등 기본 배속, battle = 전투 배속 토글, boost = 의식 연출을 눌러서 빨리 넘길 때,
 *  ui = 전투 재생 밖의 연출(카드 놓기, 주문, 시계, 대전 등)을 짧게. UI_QUICK 이면 길이가 0.75배 (0.2초 → 0.15초) */
export const UI_QUICK = 4 / 3;
export const tweenConfig = { base: 1, battle: 1, boost: 1, ui: 1, get speed() { return this.base * this.battle * this.boost * this.ui; } };

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

/** 시간 기반 트윈. onUpdate(t 0~1, eased) */
export function tween(ms, onUpdate, easing = ease.inOutQuad) {
  return new Promise((resolve) => {
    let elapsed = 0;
    const tick = (ticker) => {
      elapsed += ticker.deltaMS * tweenConfig.speed; // 도중에 배속이 바뀌어도 바로 따른다
      let t = Math.min(1, elapsed / Math.max(1, ms));
      try { onUpdate(t, easing(t)); } catch (e) { t = 1; if (DEBUG) console.warn(e); } // 파괴된 객체 보호
      if (t >= 1) { Ticker.shared.remove(tick); resolve(); }
    };
    Ticker.shared.add(tick);
  });
}

function resolvePath(obj, path) {
  const parts = path.split('.');
  const key = parts.pop();
  let o = obj;
  for (const p of parts) o = o[p];
  return [o, key];
}

/** 속성 트윈: tweenTo(sprite, {x:100, 'scale.x':0}, 300) */
export function tweenTo(obj, props, ms, easing = ease.inOutQuad) {
  const items = Object.entries(props).map(([path, to]) => {
    const [o, k] = resolvePath(obj, path);
    return { o, k, from: o[k], to };
  });
  return tween(ms, (_t, e) => {
    if (obj.destroyed) return;
    for (const it of items) it.o[it.k] = it.from + (it.to - it.from) * e;
  }, easing);
}

/** 배속이 적용되는 대기 */
export async function wait(ms) {
  for (let left = ms; left > 0;) { // 짧게 끊어 기다려서 도중에 바뀐 배속을 따른다
    const step = Math.min(left / tweenConfig.speed, 50), t0 = performance.now();
    await waitReal(step);
    left -= Math.max(step, performance.now() - t0) * tweenConfig.speed;
  }
}
/** 배속 무시 대기 (히트스톱 등 체감 고정) */
export const waitReal = (ms) => new Promise((r) => setTimeout(r, ms));
