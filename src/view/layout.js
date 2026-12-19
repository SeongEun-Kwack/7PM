import { storage } from '../core/storage.js';
// 레이아웃 프로필: 세로(1080x1920, 모바일) / 가로(1920x1080, Steam·태블릿)
// - 방향은 시작할 때 정하고, '자동'에서 화면비가 바뀌면 다음 씬 전환 때 다시 정한다 (타이틀·결과 화면은 즉시 다시 그림).
//   진행 중인 런 화면은 전환하지 않고 레터박스로 유지한다 (런 도중 재구성은 미지원).
// - 기존 화면은 세로 좌표(PW x PH)로 저작돼 있다. 가로 전용 배치가 없는 화면은 fitPortrait 로 세로 좌표계를 가로 스테이지 안에 축소 배치한다.
// - 새 좌표는 pick(세로값, 가로값) 또는 씬별 L 표로 관리한다.

export const LAYOUT_KEY = '7pm.layout';

/** 세로 저작 기준 크기 */
export const PW = 1080;
export const PH = 1920;

/** 현재 논리 스테이지. initLayout() 이후 값이 확정된다 */
export const STAGE = { w: PW, h: PH, landscape: false };

/** 원하는 방향: 쿼리 ?layout= > 설정('7pm.layout') > 화면 비율(가로/세로 ≥ 1.2 → 가로). 안드로이드(세로 고정)에서는 설정 무시 */
export function wantLandscape(win = globalThis) {
  const q = new URLSearchParams(win.location?.search ?? '').get('layout');
  const w = win.innerWidth || PW, h = win.innerHeight || PH;
  const pref = win.Capacitor?.isNativePlatform?.() ? 'auto' : storage.get(LAYOUT_KEY);
  const mode = q === 'landscape' || q === 'portrait' ? q : pref;
  return mode === 'landscape' ? true : mode === 'portrait' ? false : w / h >= 1.2;
}

/** STAGE 를 해당 방향으로 바꾼다. 이미 만들어진 화면은 바뀌지 않으므로 씬을 새로 만들 때만 호출한다 */
export function applyLayout(landscape) {
  STAGE.landscape = landscape;
  STAGE.w = landscape ? PH : PW;
  STAGE.h = landscape ? PW : PH;
  return STAGE;
}

/** 시작 시 방향 결정 */
export function initLayout(win = globalThis) { return applyLayout(wantLandscape(win)); }

/** 방향별 값 선택 */
export const pick = (portrait, landscape) => (STAGE.landscape ? landscape : portrait);

/**
 * 세로 좌표로 만든 컨테이너를 현재 스테이지에 맞춘다. 세로에서는 아무것도 바꾸지 않는다.
 * 가로: 세로 좌표의 [top, bottom] 구간이 스테이지 높이에 들어오도록 균등 축소하고 (cx, cy) 를 중심에 둔다.
 * @param {import('pixi.js').Container} c
 * @param {{top?:number, bottom?:number, cx?:number, cy?:number, maxScale?:number}} [o]
 * @returns {number} 적용된 배율 (세로는 1)
 */
export function fitPortrait(c, { top = 0, bottom = PH, cx = STAGE.w / 2, cy = STAGE.h / 2, maxScale = 1 } = {}) {
  if (!STAGE.landscape) { c.scale.set(1); c.position.set(0, 0); return 1; }
  const s = Math.min(maxScale, STAGE.h / (bottom - top));
  c.scale.set(s);
  c.position.set(cx - (PW / 2) * s, cy - ((top + bottom) / 2) * s);
  return s;
}

/** 배경 스프라이트를 스테이지에 꽉 차게 (비율 유지, 넘치는 부분은 잘림) */
export function coverBg(sprite) {
  const tw = sprite.texture.width, th = sprite.texture.height;
  const s = Math.max(STAGE.w / tw, STAGE.h / th);
  sprite.scale.set(s);
  sprite.position.set((STAGE.w - tw * s) / 2, (STAGE.h - th * s) / 2);
  return sprite;
}

/**
 * 세로 좌표의 한 점을 가로 스테이지로 옮긴다 (축소 없음). 세로에서는 그대로.
 * x: 세로 중앙(540) 기준 오프셋을 가로 중앙(960) 기준으로. y: 0..PH 를 0..STAGE.h 로 비례 배치.
 * 토스트·배너·힌트처럼 위치만 맞으면 되는 요소에 쓴다.
 */
export function mapPortrait(x, y) {
  if (!STAGE.landscape) return { x, y };
  return { x: x + (STAGE.w - PW) / 2, y: (y * STAGE.h) / PH };
}
