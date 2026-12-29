// 부트: 폰트 → 데이터/매니페스트 → 에셋(실제 이미지 또는 더미) → 타이틀
import { Container, Graphics, Text } from 'pixi.js';
import { loadAll } from '../assets/AssetLoader.js';
import { loadFonts } from '../view/theme.js';
import { COVER, V } from '../view/layout.js';

export class BootScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
  }

  layout() { this.container.y = V.H / 2 - 970; }

  async enter() {
    const c = this.container;
    this.layout();
    c.addChild(new Graphics().rect(...COVER).fill(0x1a0d24));
    const barBg = new Graphics().roundRect(290, 1000, 500, 12, 6).fill(0x3a2440);
    const bar = new Graphics();
    c.addChild(barBg, bar);
    await loadFonts();
    const label = new Text({ text: '운명의 실을 잣는 중…', style: { fontFamily: '"Jua", sans-serif', fontSize: 34, fill: 0xf3dc9a }, resolution: 2 });
    label.anchor.set(0.5); label.position.set(540, 940);
    c.addChild(label);
    const [manifest, cards] = await Promise.all([
      fetch('assets/manifest.json').then((r) => r.json()),
      fetch('src/data/cards.json').then((r) => r.json()),
    ]);
    await loadAll(manifest, cards, (p) => bar.clear().roundRect(290, 1000, 500 * p, 12, 6).fill(0xc9a24a));
    this.mgr.data = { manifest, cards };
    await this.mgr.go('title');
  }
}
