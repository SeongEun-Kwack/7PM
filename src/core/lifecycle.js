// 일시정지/재개: 탭 숨김·앱 백그라운드 때 렌더 루프, 트윈, 오디오를 멈춘다.
// 이유(reason) 집합으로 관리 — 'hidden' 과 'app' 등 모든 이유가 풀려야 재개된다. 중복 호출 안전.
// 트윈(view/tween.js)과 fx/ui 의 틱은 Ticker.shared 위에서 돌므로 app.ticker 와 함께 멈춘다.
// 한계: 일부 대기(wait() 헬퍼)는 setTimeout 이라 일시정지 중에도 흘러간다 (다시 쓰지 않음).
import { Ticker } from 'pixi.js';
import { suspendAudio, resumeAudio } from './sfx.js';

const reasons = new Set();
let app = null;

export function initLifecycle(application) { app = application; }

export function pauseGame(reason = 'app') {
  const was = reasons.size > 0;
  reasons.add(reason);
  if (was) return;
  app?.ticker.stop();
  Ticker.shared.stop();
  suspendAudio();
}

export function resumeGame(reason = 'app') {
  if (!reasons.delete(reason) || reasons.size > 0) return;
  Ticker.shared.start();
  app?.ticker.start();
  resumeAudio();
}
