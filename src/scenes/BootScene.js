// 부트: 폰트 → 데이터/매니페스트 → 에셋(실제 이미지 또는 더미) → 타이틀
// 에셋이 오기 전이라 코드로만 그린다. 게임 화면과 같은 남색 바탕, 놋쇠 시계, 놋쇠 진행 막대
import { Container, Graphics } from 'pixi.js';
import { loadAll } from '../assets/AssetLoader.js';
import { loadFonts, M } from '../view/theme.js';
import { layBackdrop, flatSlab, makeText } from '../view/ui.js';
import { V } from '../view/layout.js';

const R = 150;                  // 시계 반지름
const BAR = { w: 520, h: 26 };  // 진행 막대

/** 놋쇠 테 시계 (매트: 평면 + 그림자 1단). 바늘은 진행률만큼 한 바퀴 돈다 */
function makeClock() {
  const c = new Container();
  const face = new Graphics()
    .circle(0, 10, R + 18).fill({ color: M.shadow, alpha: 0.3 })
    .circle(0, 0, R + 18).fill({ color: M.brassEdge })
    .circle(0, 0, R + 12).fill({ color: M.brass })
    .circle(0, 0, R - 8).fill({ color: M.parchment });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r0 = k % 3 ? R - 30 : R - 42, x = Math.sin(a), y = -Math.cos(a);
    face.moveTo(x * r0, y * r0).lineTo(x * (R - 20), y * (R - 20)).stroke({ color: M.brassEdge, width: k % 3 ? 5 : 9, cap: 'round' });
  }
  const hand = new Graphics().roundRect(-6, -R + 46, 12, R - 46 + 18, 6).fill({ color: M.brassText });
  const cap = new Graphics().circle(0, 0, 16).fill({ color: M.brassShade }).circle(0, 0, 7).fill({ color: M.brassText });
  c.addChild(face, hand, cap);
  return { view: c, hand };
}

export class BootScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
    this.body = new Container(); // 가운데 앵커 (0,0 = 화면 가운데)
    this.container.addChild(this.body);
  }

  layout() {
    layBackdrop(this.container);
    this.body.position.set(540, V.H / 2);
  }

  async enter() {
    const c = this.body;
    this.layout();
    const clock = makeClock();
    clock.view.y = -170;
    const track = flatSlab(BAR.w, BAR.h, { color: 0x0d1428, r: BAR.h / 2, shadow: 5 });
    const bar = new Graphics();
    track.y = bar.y = 150;
    c.addChild(clock.view, track, bar);
    const draw = (p) => {
      clock.hand.rotation = p * Math.PI * 2;
      bar.clear();
      if (p > 0) bar.roundRect(-BAR.w / 2 + 4, -BAR.h / 2 + 4, Math.max(BAR.h - 8, (BAR.w - 8) * p), BAR.h - 8, (BAR.h - 8) / 2).fill({ color: M.brass });
    };
    await loadFonts();
    const label = makeText('운명의 실을 잣는 중…', { size: 38 });
    label.y = 80;
    c.addChild(label);
    const [manifest, cards] = await Promise.all([
      fetch('assets/manifest.json').then((r) => r.json()),
      fetch('src/data/cards.json').then((r) => r.json()),
    ]);
    await loadAll(manifest, cards, draw);
    this.mgr.data = { manifest, cards };
    await this.mgr.go('title');
  }
}
