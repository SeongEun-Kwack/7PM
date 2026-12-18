// 씬 매니저: register(name, factory) → go(name, params). 전환 시 검은 막으로 페이드
import { Graphics } from 'pixi.js';
import { tween } from '../view/tween.js';
import { STAGE } from '../view/layout.js';

export class SceneManager {
  /** @param {import('pixi.js').Container} root 논리 스테이지(STAGE) @param {import('pixi.js').Application} app */
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.factories = new Map();
    this.current = null;
    this.currentName = '';
    this.data = null;
    this.params = undefined; // 현재 씬 진입 인자 (방향 전환 시 같은 씬을 다시 만들 때 사용)
    this.busy = false; // 전환 중
    /** @type {(() => void) | null} 새 씬을 만들기 직전 호출 (main.js: 방향 재결정) */
    this.beforeBuild = null;
    this.curtain = new Graphics().rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x07030c });
    this.curtain.alpha = 0;
    this.curtain.eventMode = 'none';
    app.ticker.add((t) => this.current?.update?.(t.deltaMS));
  }

  register(name, factory) { this.factories.set(name, factory); return this; }

  async go(name, params) {
    const factory = this.factories.get(name);
    if (!factory) throw new Error(`Unknown scene: ${name}`);
    this.busy = true;
    this.root.addChild(this.curtain);
    this.curtain.eventMode = 'static';
    if (this.current) await tween(220, (_t, e) => { this.curtain.alpha = e; });
    if (this.current) {
      this.current.exit?.();
      this.root.removeChild(this.current.container);
      this.current.container.destroy({ children: true });
    }
    this.beforeBuild?.();
    this.curtain.clear().rect(0, 0, STAGE.w, STAGE.h).fill({ color: 0x07030c }); // 방향이 바뀌었을 수 있음
    const scene = factory(this);
    this.current = scene;
    this.currentName = name;
    this.params = params;
    this.root.addChildAt(scene.container, 0);
    const entering = scene.enter(params);
    this.curtain.alpha = 1;
    tween(260, (_t, e) => { this.curtain.alpha = 1 - e; }).then(() => { this.curtain.eventMode = 'none'; });
    this.busy = false;
    await entering;
  }
}
