// 부트스트랩: Pixi Application, 논리 스테이지(세로 1080x1920 / 가로 1920x1080) 레터박스, 씬 등록
import './platform/native.js'; // 반드시 첫 import: 저장소 백엔드를 initStorage 전에 등록 (브라우저에서는 no-op)
import { Application, Container, Graphics } from 'pixi.js';
import { SceneManager } from './core/SceneManager.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { RunScene } from './scenes/RunScene.js';
import { EndScene } from './scenes/EndScene.js';
import { tweenConfig } from './view/tween.js';
import { STAGE, initLayout, wantLandscape, applyLayout, updateView } from './view/layout.js';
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

  // 논리 스테이지 루트: 화면에 맞춰 균등 스케일 + 중앙 정렬.
  // 가로는 창 비율만큼 가시 영역(STAGE.view)을 넓혀 화면을 채우고(배경·HUD 가 가장자리까지), 세로는 레터박스.
  // 가시 영역 밖은 검은 띠로 가린다 (마스크 대신: 스텐실 비용 절약)
  const root = new Container();
  const bars = new Graphics();
  app.stage.addChild(root, bars);

  const fit = () => {
    const w = app.screen.width, h = app.screen.height;
    const s = updateView(w, h);
    root.scale.set(s);
    root.position.set((w - STAGE.w * s) / 2, (h - STAGE.h * s) / 2);
    const v = STAGE.view;
    const x0 = root.x + v.x * s, y0 = root.y + v.y * s, x1 = x0 + v.w * s, y1 = y0 + v.h * s;
    bars.clear().rect(0, 0, w, y0).rect(0, y1, w, h - y1).rect(0, 0, x0, h).rect(x1, 0, w - x1, h).fill(0x07030c);
  };
  app.renderer.on('resize', fit);
  fit();

  const scenes = new SceneManager(root, app);
  scenes
    .register('boot', (m) => new BootScene(m))
    .register('title', (m) => new TitleScene(m))
    .register('run', (m) => new RunScene(m))
    .register('end', (m) => new EndScene(m));

  // '자동' 방향: 화면비가 기준(1.2)을 넘나들면 가로↔세로를 다시 구성한다 (PC 창 크기 조절).
  // 검은 막 + '화면을 잠시 조정합니다....' 를 페이드인 → 현재 씬을 새 방향으로 다시 만들고 → 페이드아웃.
  // 런 화면은 준비 단계(카드 내기)에서만 다시 만든다. 연출·전투 중이면 기다렸다가 준비 단계가 되는 순간 전환.
  // 씬이 바뀔 때도(beforeBuild) 방향을 다시 정한다.
  scenes.beforeBuild = () => {
    const want = wantLandscape();
    if (want !== STAGE.landscape) { applyLayout(want); fit(); }
  };
  const veil = document.createElement('div');
  veil.textContent = '화면을 잠시 조정합니다....';
  veil.style.cssText = 'position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;'
    + 'background:#000;color:#e9d9a8;font:600 22px "Gowun Batang",serif;letter-spacing:1px;'
    + 'opacity:0;pointer-events:none;transition:opacity 260ms ease';
  document.body.appendChild(veil);
  const VEIL_MS = 280;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canRelayout = () => {
    const name = scenes.currentName;
    if (scenes.busy) return false;
    if (name === 'title' || name === 'end') return true;
    if (name === 'run') return !!scenes.current?.canRelayout?.();
    return false; // boot: 타이틀로 넘어갈 때 beforeBuild 가 처리
  };
  let switching = false;
  const reorient = async () => {
    if (switching || wantLandscape() === STAGE.landscape || !canRelayout()) return;
    switching = true;
    veil.style.pointerEvents = 'auto';
    veil.style.opacity = '1';
    await sleep(VEIL_MS);
    if (canRelayout() && wantLandscape() !== STAGE.landscape) {
      const name = scenes.currentName;
      const params = name === 'run' ? { run: scenes.current.run, resume: true } : { ...scenes.params, relayout: true };
      scenes.go(name, params); // beforeBuild 가 새 방향을 적용 (씬 진입 연출은 막 뒤에서 진행)
      await sleep(VEIL_MS + 120);
    }
    veil.style.opacity = '0';
    veil.style.pointerEvents = 'none';
    await sleep(VEIL_MS);
    switching = false;
    reorient(); // 전환 중에 창이 다시 바뀌었으면 한 번 더
  };
  let relayoutTimer = 0;
  app.renderer.on('resize', () => {
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(reorient, 300); // 창 크기를 끄는 동안 여러 번 다시 만들지 않도록
  });
  // 연출·전투 중이라 미뤄 둔 전환: 준비 단계가 되면 실행
  setInterval(reorient, 500);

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
  // 웹: Esc = 뒤로가기. Electron 은 셸이 desktop:esc 로 따로 보내므로(native.js) 여기서는 건너뛴다(이중 호출 방지)
  if (!globalThis.__7pmDesktop) {
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat) window.__7pmBack(); });
  }

  await scenes.go('boot');
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:12px;white-space:pre-wrap">${e.stack ?? e}</pre>`);
});
