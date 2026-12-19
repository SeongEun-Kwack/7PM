// 씬 매니저: register(name, factory) → go(name, params). 전환 시 검은 막으로 페이드
import { Graphics } from 'pixi.js';
import { tween } from '../view/tween.js';
import { clearViewListeners } from '../view/layout.js';

// 가시 영역이 스테이지보다 넓어도(가로 창) 다 덮도록 넉넉한 막
const CURTAIN = [-4000, -4000, 10000, 10000];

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
    this.curtain = new Graphics().rect(...CURTAIN).fill({ color: 0x07030c });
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
    clearViewListeners(); // 이전 씬의 외곽 앵커·배경 맞춤 해제 (방향 재결정보다 먼저)
    this.beforeBuild?.();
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
