// 아주 작은 트윈 헬퍼 (외부 라이브러리 없음). 모든 함수는 Promise 반환
import { Ticker } from 'pixi.js';

const DEBUG = typeof location !== 'undefined' && /[?&]debug=1/.test(location.search);

/** 전역 애니메이션 배속. base = ?fast=1 등 기본 배속, battle = 전투 배속 토글 */
export const tweenConfig = { base: 1, battle: 1, get speed() { return this.base * this.battle; } };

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
    // 배속은 매 프레임 읽는다: 진행 중인 트윈도 배속 변경(탭 빨리감기·건너뛰기)을 바로 따른다
    const dur = Math.max(1, ms);
    let elapsed = 0;
    const tick = (ticker) => {
      elapsed += ticker.deltaMS * tweenConfig.speed;
      let t = Math.min(1, elapsed / dur);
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
export const wait = (ms) => new Promise((r) => setTimeout(r, ms / tweenConfig.speed));
/** 배속 무시 대기 (히트스톱 등 체감 고정) */
export const waitReal = (ms) => new Promise((r) => setTimeout(r, ms));
