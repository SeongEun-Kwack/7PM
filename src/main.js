// 부트스트랩: Pixi Application, 화면 비율에 맞춰 늘어나는 스테이지(view/layout.js), 씬 등록
import { Application, Container, Graphics, Text, TextureSource } from 'pixi.js';
import { SceneManager } from './core/SceneManager.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { RunScene } from './scenes/RunScene.js';
import { EndScene } from './scenes/EndScene.js';
import { tweenConfig } from './view/tween.js';
import { RENDER } from './view/ui.js';
import { V, LAYOUT, setView } from './view/layout.js';
import { adSlot, bannerSize } from './core/adSlot.js';
import { createAds } from './core/ads.js';

// 큰 그림(카드 원화 900px 안팎)을 작게 줄여 그릴 때 계단 현상이 없도록 모든 텍스처에 밉맵을 만든다
TextureSource.defaultOptions.autoGenerateMipmaps = true;

async function main() {
  const app = new Application();
  const box = document.getElementById('app');
  adSlot.fit();
  await app.init({
    resizeTo: box,
    background: 0x07030c,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2.5),
    autoDensity: true,
  });
  box.appendChild(app.canvas);

  // 스테이지 루트: x 540 이 화면 가운데, y 0 이 위. 세로 화면은 비율과 상관없이 꽉 채운다.
  // bars 는 지원하지 않는 가로 화면에서 양옆을 가리는 띠
  const root = new Container();
  const bars = new Graphics();
  app.stage.addChild(root, bars);

  let scenes = null;
  const fit = () => {
    const w = app.screen.width, h = app.screen.height;
    setView(w, h);
    const s = V.scale;
    root.scale.set(s);
    // 글자 해상도 = 화면 픽셀/스테이지 픽셀 (카드 속 작은 글자는 한 번 더 줄어드므로 1.5배 여유, 1~3 사이)
    const res = Math.min(3, Math.max(1, Math.ceil(s * app.renderer.resolution * 1.5 * 4) / 4));
    if (res !== RENDER.textRes) {
      RENDER.textRes = res;
      const walk = (n) => { if (n instanceof Text) n.resolution = res; n.children?.forEach(walk); };
      walk(root);
    }
    root.position.set(w / 2 - 540 * s, 0);
    const side = (w - V.W * s) / 2;
    bars.clear();
    if (side > 0.5) bars.rect(0, 0, side, h).rect(w - side, 0, side, h).fill(0x07030c);
    scenes?.current?.layout?.();
  };
  app.renderer.on('resize', fit);
  fit();
  // 창 크기뿐 아니라 광고 칸이 켜지고 꺼질 때도 게임 영역이 바뀐다
  window.addEventListener('resize', () => adSlot.fit());
  new ResizeObserver(() => app.queueResize()).observe(box);

  // 앱에서는 상단 광고 칸(#ad-top) 자리에 AdMob 배너를 겹친다
  const cap = window.Capacitor;
  const ads = createAds(cap?.Plugins?.AdMob, {
    testing: Boolean(cap?.DEBUG),
    size: () => (bannerSize(window.innerWidth)[0] === 728 ? 'LEADERBOARD' : 'BANNER'),
  });

  scenes = new SceneManager(root, app);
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
    app, scenes, tweenConfig, adSlot, V, LAYOUT,
    toScreen: (x, y) => ({ x: root.x + x * root.scale.x, y: root.y + y * root.scale.y }),
  };

  await scenes.go('boot');
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:12px;white-space:pre-wrap">${e.stack ?? e}</pre>`);
});
