// 부트스트랩: Pixi Application, 1080x1920 논리 스테이지 레터박스, 씬 등록
import { Application, Container, Graphics, Text, TextureSource } from 'pixi.js';
import { SceneManager } from './core/SceneManager.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { RunScene } from './scenes/RunScene.js';
import { EndScene } from './scenes/EndScene.js';
import { tweenConfig } from './view/tween.js';
import { RENDER } from './view/ui.js';
import { createAds } from './core/ads.js';

// 큰 그림(카드 원화 900px 안팎)을 작게 줄여 그릴 때 계단 현상이 없도록 모든 텍스처에 밉맵을 만든다
TextureSource.defaultOptions.autoGenerateMipmaps = true;

const STAGE_W = 1080;
const STAGE_H = 1920;

async function main() {
  const app = new Application();
  const host = document.getElementById('app');
  await app.init({
    resizeTo: host,
    background: 0x07030c,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2.5),
    autoDensity: true,
  });
  host.appendChild(app.canvas);

  // 논리 스테이지 루트: 화면에 맞춰 균등 스케일 + 중앙 정렬(레터박스).
  // 마스크 대신 검은 띠로 바깥을 가린다 (스텐실 비용 절약)
  const root = new Container();
  const bars = new Graphics();
  app.stage.addChild(root, bars);

  const fit = () => {
    const w = app.screen.width, h = app.screen.height;
    const s = Math.min(w / STAGE_W, h / STAGE_H);
    root.scale.set(s);
    // 글자 해상도 = 화면 픽셀/스테이지 픽셀 (카드 속 작은 글자는 한 번 더 줄어드므로 1.5배 여유, 1~3 사이)
    const res = Math.min(3, Math.max(1, Math.ceil(s * app.renderer.resolution * 1.5 * 4) / 4));
    if (res !== RENDER.textRes) {
      RENDER.textRes = res;
      const walk = (n) => { if (n instanceof Text) n.resolution = res; n.children?.forEach(walk); };
      walk(root);
    }
    root.position.set((w - STAGE_W * s) / 2, (h - STAGE_H * s) / 2);
    const x1 = root.x + STAGE_W * s, y1 = root.y + STAGE_H * s;
    bars.clear().rect(0, 0, w, root.y).rect(0, y1, w, h - y1).rect(0, 0, root.x, h).rect(x1, 0, w - x1, h).fill(0x07030c);
  };
  app.renderer.on('resize', fit);
  fit();

  // 앱의 배너 광고: 배너 높이만큼 게임 영역을 줄여 서로 겹치지 않게 한다
  const cap = window.Capacitor;
  const ads = createAds(cap?.Plugins?.AdMob, {
    testing: Boolean(cap?.DEBUG),
    onInset: (px) => { host.style.bottom = `${px}px`; app.resize(); },
  });

  const scenes = new SceneManager(root, app);
  scenes.ads = ads;
  scenes.onChange = (name) => ads.onScene(name);
  scenes
    .register('boot', (m) => new BootScene(m))
    .register('title', (m) => new TitleScene(m))
    .register('run', (m) => new RunScene(m))
    .register('end', (m) => new EndScene(m));

  // ?fast=1 : 연출 4배속 (테스트용)
  if (new URLSearchParams(location.search).has('fast')) tweenConfig.base = 4;
  // 자동화 테스트용 핸들 (UI 없음): 스테이지 좌표 → 화면 좌표 변환 제공
  window.__game = {
    app, scenes, tweenConfig,
    toScreen: (x, y) => ({ x: root.x + x * root.scale.x, y: root.y + y * root.scale.y }),
  };

  await scenes.go('boot');
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:12px;white-space:pre-wrap">${e.stack ?? e}</pre>`);
});
