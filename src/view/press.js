// 길게 누르기. 손을 떼거나 움직이면 취소한다
const LONG_PRESS = 430; // ms
const SLOP = 14;        // px (전역 좌표)

/** @param {(at:{x:number,y:number})=>void} onLong at: 누른 곳의 전역 좌표 */
export function longPress(target, onLong) {
  let timer = null, at = null;
  const cancel = () => { clearTimeout(timer); timer = null; };
  target.on('pointerdown', (e) => {
    cancel();
    at = { x: e.global.x, y: e.global.y };
    timer = setTimeout(() => { timer = null; if (!target.destroyed) onLong(at); }, LONG_PRESS);
  });
  target.on('globalpointermove', (e) => { if (timer && Math.hypot(e.global.x - at.x, e.global.y - at.y) > SLOP) cancel(); });
  for (const ev of ['pointerup', 'pointerupoutside', 'pointercancel']) target.on(ev, cancel);
}
