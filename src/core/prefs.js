// 사용자 설정 값 (storage 에 저장). 화면 코드와 설정 메뉴가 공유한다.
import { storage } from './storage.js';

const SPEED_KEY = '7pm.speed';
export const SPEEDS = [1, 2, 4];
let speed = null; // 첫 사용 때 읽음 (initStorage 이후)
const listeners = new Set();

/** 기본 전투 배속 (1·2·4) */
export function getBattleSpeed() {
  if (speed == null) { const v = Number(storage.get(SPEED_KEY)); speed = SPEEDS.includes(v) ? v : 1; }
  return speed;
}

export function setBattleSpeed(v) {
  if (!SPEEDS.includes(v)) return;
  speed = v;
  storage.set(SPEED_KEY, String(v));
  for (const f of listeners) f(v);
}

/** 배속이 바뀔 때 부를 함수를 등록. 해제 함수를 돌려준다 */
export function onBattleSpeedChange(f) { listeners.add(f); return () => listeners.delete(f); }
