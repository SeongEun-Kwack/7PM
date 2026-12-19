// 부트스트랩: Pixi Application, 논리 스테이지(세로 1080x1920 / 가로 1920x1080) 레터박스, 씬 등록
import './platform/native.js'; // 반드시 첫 import: 저장소 백엔드를 initStorage 전에 등록 (브라우저에서는 no-op)
import { Application, Container, Graphics } from 'pixi.js';
import { SceneManager } from './core/SceneManager.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { RunScene } from './scenes/RunScene.js';
import { EndScene } from './scenes/EndScene.js';
import { tweenConfig } from './view/tween.js';
import { STAGE, initLayout, wantLandscape, applyLayout } from './view/layout.js';
import { initStorage } from './core/storage.js';
import { handleModalBack } from './view/overlays.js';
import { initLifecycle, pauseGame, resumeGame } from './core/lifecycle.js';


async function main() {
  await initStorage(); // 저장 데이터를 캐시로 읽어온 뒤 씬 시작
  initLayout(); // 세로/가로 결정 (씬 생성 전)
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: 0x07030c,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.getElementById('app').appendChild(app.canvas);

  // 논리 스테이지 루트: 화면에 맞춰 균등 스케일 + 중앙 정렬(레터박스).
  // 마스크 대신 검은 띠로 바깥을 가린다 (스텐실 비용 절약)
  const root = new Container();
  const bars = new Graphics();
  app.stage.addChild(root, bars);

  const fit = () => {
    const w = app.screen.width, h = app.screen.height;
    const s = Math.min(w / STAGE.w, h / STAGE.h);
    root.scale.set(s);
    root.position.set((w - STAGE.w * s) / 2, (h - STAGE.h * s) / 2);
    const x1 = root.x + STAGE.w * s, y1 = root.y + STAGE.h * s;
    bars.clear().rect(0, 0, w, root.y).rect(0, y1, w, h - y1).rect(0, 0, root.x, h).rect(x1, 0, w - x1, h).fill(0x07030c);
  };
  app.renderer.on('resize', fit);
  fit();

  const scenes = new SceneManager(root, app);
  scenes
    .register('boot', (m) => new BootScene(m))
    .register('title', (m) => new TitleScene(m))
    .register('run', (m) => new RunScene(m))
    .register('end', (m) => new EndScene(m));

  // '자동' 방향: 화면비가 기준(1.2)을 넘나들면 다음 씬부터 새 방향. 타이틀·결과 화면은 바로 다시 만든다.
  // 런 화면은 상태를 잃지 않도록 그대로 두고(레터박스) 런이 끝나 씬이 바뀔 때 적용된다.
  scenes.beforeBuild = () => {
    const want = wantLandscape();
    if (want !== STAGE.landscape) { applyLayout(want); fit(); }
  };
  let relayoutTimer = 0;
  app.renderer.on('resize', () => {
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(() => {
      const name = scenes.currentName;
      if (scenes.busy || wantLandscape() === STAGE.landscape) return;
      if (name === 'title' || name === 'end') scenes.go(name, { ...scenes.params, relayout: true });
    }, 300); // 창 크기를 끄는 동안 여러 번 다시 만들지 않도록
  });

  // ?fast=1 : 연출 4배속 (테스트용)
  if (new URLSearchParams(location.search).has('fast')) tweenConfig.base = 4;
  // 자동화 테스트용 핸들 (UI 없음): 스테이지 좌표 → 화면 좌표 변환 제공
  window.__game = {
    app, scenes, tweenConfig, layout: STAGE,
    toScreen: (x, y) => ({ x: root.x + x * root.scale.x, y: root.y + y * root.scale.y }),
  };

  // 일시정지/재개: 탭 숨김 + 네이티브 셸(Capacitor/Electron)에서 직접 호출
  initLifecycle(app);
  document.addEventListener('visibilitychange', () => (document.hidden ? pauseGame('hidden') : resumeGame('hidden')));
  window.__7pmLifecycle = { pauseGame, resumeGame };

  // 뒤로가기(안드로이드): 모달 닫기 → 씬 처리(런: 타이틀 확인) → false 면 네이티브 셸이 앱을 내린다
  window.__7pmBack = () => handleModalBack() || (scenes.current?.onBack?.() ?? false);

  await scenes.go('boot');
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:12px;white-space:pre-wrap">${e.stack ?? e}</pre>`);
});
