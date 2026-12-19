// 연출 효과: 파티클, 화면 흔들림, 링 버스트, 광선, 떠오르는 숫자, 코인 비행, 운명의 실 끊김
import { Container, Graphics, Sprite, Texture, Ticker } from 'pixi.js';
import { C } from './theme.js';
import { makeText } from './ui.js';
import { tween, tweenConfig, ease } from './tween.js';
import { format } from '../core/bignum.js';
import { getFxTexture } from '../assets/AssetLoader.js';
import { STAGE } from './layout.js';

// 파티클 텍스처 (캔버스로 1회 생성)
const TEX = {};
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return Texture.from(c);
}
function textures() {
  if (TEX.dot) return TEX;
  TEX.dot = getFxTexture('dot') ?? canvasTex(32, (x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
  });
  TEX.spark = getFxTexture('spark') ?? canvasTex(48, (x, s) => {
    const m = s / 2;
    x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(m, 0); x.quadraticCurveTo(m, m, s, m); x.quadraticCurveTo(m, m, m, s);
    x.quadraticCurveTo(m, m, 0, m); x.quadraticCurveTo(m, m, m, 0); x.fill();
  });
  TEX.shard = getFxTexture('shard') ?? canvasTex(32, (x) => {
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 2); x.lineTo(30, 10); x.lineTo(12, 30); x.closePath(); x.fill();
  });
  TEX.star = getFxTexture('star') ?? canvasTex(48, (x, s) => {
    x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.2 : s * 0.48;
      x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    }
    x.closePath(); x.fill();
  });
  TEX.ray = getFxTexture('ray') ?? canvasTex(64, (x, s) => {
    const g = x.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, s / 2 - 6); x.lineTo(s, s / 2 - 1); x.lineTo(s, s / 2 + 1); x.lineTo(0, s / 2 + 6); x.fill();
  });
  return TEX;
}

export class Fx {
  /**
   * @param {Container} layer  효과가 그려질 레이어 (스테이지 좌표 1080x1920)
   * @param {Container} shakeTarget 흔들 대상(월드 컨테이너)
   */
  constructor(layer, shakeTarget, { topLayer = layer, textBoost = 1 } = {}) {
    this.layer = layer;
    this.topLayer = topLayer; // 전체 화면 번쩍임이 올라가는, 변환 없는 스테이지 좌표 레이어
    this.textBoost = textBoost; // 레이어가 축소돼 있을 때 떠오르는 글자를 키우는 배율
    this.shakeTarget = shakeTarget;
    this.shakeOrigin = { x: shakeTarget.x, y: shakeTarget.y }; // 흔들림이 끝나면 돌아갈 기준 위치
    this.parts = [];
    this.shakePower = 0;
    textures();
    this._tick = (t) => this.update(t.deltaMS / 1000);
    Ticker.shared.add(this._tick);
  }

  destroy() { Ticker.shared.remove(this._tick); }

  /** 뷰의 중심을 효과 레이어 좌표로 */
  posOf(view) { return this.layer.toLocal(view.getGlobalPosition()); }

  update(dt) {
    dt *= Math.min(tweenConfig.speed, 3);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1 || p.s.destroyed) { p.s.destroy(); this.parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt;
      p.s.x += p.vx * dt; p.s.y += p.vy * dt;
      p.s.rotation += p.spin * dt;
      p.s.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      p.s.scale.set(p.scale * (p.shrink ? 1 - k * 0.7 : 1));
    }
    // 화면 흔들림 (감쇠)
    if (this.shakePower > 0.3) {
      this.shakeTarget.x = this.shakeOrigin.x + (Math.random() - 0.5) * this.shakePower;
      this.shakeTarget.y = this.shakeOrigin.y + (Math.random() - 0.5) * this.shakePower;
      this.shakePower *= Math.pow(0.0008, dt);
    } else if (this.shakePower) {
      this.shakePower = 0; this.shakeTarget.x = this.shakeOrigin.x; this.shakeTarget.y = this.shakeOrigin.y;
    }
  }

  /** 파티클 버스트 */
  burst(x, y, { n = 16, tex = 'dot', colors = [C.goldLight], speed = 420, life = 0.8, g = 600, scale = 0.6, spread = Math.PI * 2, dir = -Math.PI / 2, drag = 1.5, spin = 6, shrink = true, jitter = 0 } = {}) {
    const T = textures();
    for (let i = 0; i < n; i++) {
      const s = new Sprite(T[tex]);
      s.anchor.set(0.5);
      s.tint = colors[i % colors.length];
      s.blendMode = tex === 'shard' ? 'normal' : 'add';
      s.position.set(x + (Math.random() - 0.5) * jitter, y + (Math.random() - 0.5) * jitter);
      const a = dir + (Math.random() - 0.5) * spread, v = speed * (0.35 + Math.random() * 0.65);
      const sc = scale * (0.6 + Math.random() * 0.8);
      this.layer.addChild(s);
      this.parts.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, drag, spin: (Math.random() - 0.5) * spin, age: 0, life: life * (0.6 + Math.random() * 0.5), scale: sc, shrink });
    }
  }

  shake(power) { this.shakePower = Math.min(60, Math.max(this.shakePower, power)); }

  /** 확장되는 링 */
  ring(x, y, { color = C.goldLight, r0 = 30, r1 = 200, width = 10, ms = 500 } = {}) {
    const g = new Graphics();
    g.position.set(x, y);
    g.blendMode = 'add';
    this.layer.addChild(g);
    return tween(ms, (_t, e) => {
      g.clear().circle(0, 0, r0 + (r1 - r0) * e).stroke({ color, width: width * (1 - e) + 1, alpha: 1 - e });
    }, ease.outCubic).then(() => g.destroy());
  }

  /** 방사 광선 (별 진화) */
  rays(x, y, { color = C.goldLight, n = 14, len = 420, ms = 1100 } = {}) {
    const c = new Container();
    c.position.set(x, y);
    const T = textures();
    for (let i = 0; i < n; i++) {
      const s = new Sprite(T.ray);
      s.anchor.set(0, 0.5);
      s.rotation = (i / n) * Math.PI * 2;
      s.width = len * (0.7 + (i % 3) * 0.15); s.height = 40;
      s.tint = color; s.blendMode = 'add';
      c.addChild(s);
    }
    this.layer.addChild(c);
    return tween(ms, (t) => {
      c.rotation = t * 0.8;
      c.alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      c.scale.set(0.4 + t * 0.8);
    }, ease.linear).then(() => c.destroy({ children: true }));
  }

  /** 떠오르는 숫자/글자. big=0..1 크기 가중 */
  floatText(x, y, str, { color = 0xffffff, size = 52, stroke = 0x2a0a10, rise = 110, ms = 900, big = 0 } = {}) {
    const t = makeText(str, { size: size * this.textBoost * (1 + big * 0.9), bold: true, fill: color, stroke, strokeWidth: 8, title: /^[-+0-9.,KMBTa-z×]+$/.test(str) });
    t.position.set(x, y);
    this.layer.addChild(t);
    const y0 = y;
    return tween(ms, (k) => {
      const pop = k < 0.15 ? ease.outBack(k / 0.15) : 1;
      t.scale.set(0.4 + 0.6 * pop);
      t.y = y0 - rise * ease.outCubic(k);
      t.alpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
    }, ease.linear).then(() => t.destroy());
  }

  /** 피해 숫자: 최대 HP 대비 크기 */
  damage(x, y, dmg, maxHp) {
    const big = Math.min(1, dmg / Math.max(1, maxHp));
    return this.floatText(x + (Math.random() - 0.5) * 40, y - 20, `-${format(dmg)}`, { color: 0xffe0e0, stroke: 0x7a0a1a, big });
  }

  /** 금화가 from → to 로 날아감 */
  async coins(from, to, n = 5, onEach) {
    const T = textures();
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const s = new Graphics().circle(0, 0, 14).fill({ color: C.gold }).stroke({ color: C.goldDark, width: 3 }).circle(0, 0, 8).stroke({ color: C.goldLight, width: 2 });
      s.position.set(from.x, from.y);
      this.layer.addChild(s);
      const mx = (from.x + to.x) / 2 + (Math.random() - 0.5) * 260, my = Math.min(from.y, to.y) - 120 - Math.random() * 120;
      jobs.push(new Promise((r) => setTimeout(r, i * 70)).then(() => tween(520, (k) => {
        const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k;
        s.x = a * from.x + b * mx + c * to.x;
        s.y = a * from.y + b * my + c * to.y;
        s.scale.set(1 + Math.sin(k * Math.PI) * 0.4);
      }, ease.inOutQuad)).then(() => {
        s.destroy();
        this.burst(to.x, to.y, { n: 4, tex: 'spark', colors: [C.goldLight], speed: 160, life: 0.35, g: 0, scale: 0.4 });
        onEach?.(i);
      }));
    }
    void T;
    await Promise.all(jobs);
  }

  /** 운명의 실: a → b 분홍 실이 팽팽해졌다가 가운데서 끊어짐 */
  async threadSnap(a, b) {
    const g = new Graphics();
    this.layer.addChild(g);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    await tween(260, (_t, e) => {
      g.clear().moveTo(a.x, a.y).quadraticCurveTo(mx, my + 60 * (1 - e), b.x, b.y).stroke({ color: C.rose, width: 5, alpha: 0.95 });
    }, ease.outQuad);
    this.burst(mx, my, { n: 14, tex: 'spark', colors: [C.rose, 0xffffff], speed: 300, life: 0.5, g: 200, scale: 0.5 });
    await tween(380, (_t, e) => {
      g.clear();
      const pull = 0.5 - 0.45 * e;
      g.moveTo(a.x, a.y).quadraticCurveTo(a.x + (mx - a.x) * 0.5, a.y + (my - a.y) * 0.5 + 40 * e, a.x + (b.x - a.x) * pull, a.y + (b.y - a.y) * pull + 80 * e)
        .stroke({ color: C.rose, width: 4, alpha: 1 - e });
      g.moveTo(b.x, b.y).quadraticCurveTo(b.x + (mx - b.x) * 0.5, b.y + (my - b.y) * 0.5 + 40 * e, b.x + (a.x - b.x) * pull, b.y + (a.y - b.y) * pull + 80 * e)
        .stroke({ color: C.rose, width: 4, alpha: 1 - e });
    }, ease.outCubic);
    g.destroy();
  }

  /** 전체 화면 번쩍임 */
  flash(color = 0xffffff, alpha = 0.5, ms = 300) {
    const v = STAGE.view;
    const g = new Graphics().rect(v.x, v.y, v.w, v.h).fill({ color });
    g.alpha = alpha;
    this.topLayer.addChild(g);
    return tween(ms, (_t, e) => { g.alpha = alpha * (1 - e); }).then(() => g.destroy());
  }
}
