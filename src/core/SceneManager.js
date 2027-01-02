// 씬 매니저: register(name, factory) → go(name, params). 전환 시 검은 막으로 페이드
import { Graphics } from 'pixi.js';
import { tween } from '../view/tween.js';
import { COVER } from '../view/layout.js';

export class SceneManager {
  /** @param {import('pixi.js').Container} root 스테이지 @param {import('pixi.js').Application} app */
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.factories = new Map();
    this.current = null;
    this.currentName = '';
    this.data = null;
    this.onChange = null; // 씬이 바뀔 때 이름을 받는다 (광고)
    this.curtain = new Graphics().rect(...COVER).fill({ color: 0x07030c });
    this.curtain.alpha = 0;
    this.curtain.eventMode = 'none';
    app.ticker.add((t) => this.current?.update?.(t.deltaMS));
  }

  register(name, factory) { this.factories.set(name, factory); return this; }

  async go(name, params) {
    const factory = this.factories.get(name);
    if (!factory) throw new Error(`Unknown scene: ${name}`);
    this.root.addChild(this.curtain);
    this.curtain.eventMode = 'static';
    if (this.current) await tween(220, (_t, e) => { this.curtain.alpha = e; });
    if (this.current) {
      this.current.exit?.();
      this.root.removeChild(this.current.container);
      this.current.container.destroy({ children: true });
    }
    const scene = factory(this);
    this.current = scene;
    this.currentName = name;
    this.onChange?.(name);
    this.root.addChildAt(scene.container, 0);
    const entering = scene.enter(params);
    this.curtain.alpha = 1;
    tween(260, (_t, e) => { this.curtain.alpha = 1 - e; }).then(() => { this.curtain.eventMode = 'none'; });
    await entering;
  }
}
