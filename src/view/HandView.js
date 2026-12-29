// 손패: 부채꼴 배치(장수 무제한, 많으면 겹침). 드래그 · 탭 선택 · 길게 눌러 확대 보기
import { Container } from 'pixi.js';
import { CardView, CW } from './CardView.js';
import { tween, tweenTo, ease } from './tween.js';
import { LAYOUT } from './layout.js';

const MAX_DROP = 18;     // px [제안] 부채 양끝 낙차 상한. 넘기면 버리기 칸, 덱을 덮는다
const DRAG_START = 14;   // px (스테이지 좌표)
const LONG_PRESS = 430;  // ms

export class HandView extends Container {
  /**
   * @param {{dragLayer:Container, toStage:(g:any)=>{x:number,y:number},
   *   onTap:(v:CardView)=>void, onLongPress:(v:CardView)=>void,
   *   onDragStart:(v:CardView)=>void, onDragMove:(v:CardView, p:any)=>void, onDrop:(v:CardView, p:any)=>boolean}} o
   */
  constructor(o) {
    super();
    this.o = o;
    this.place();
    /** @type {CardView[]} */
    this.cards = [];
    this.selected = null;
    this.enabled = true;
  }

  /** 화면 크기에 맞춘 자리 (아래 앵커) */
  place() { const h = LAYOUT.hand; this.position.set(h.x, h.y); this.scale.set(h.scale); }

  /** 카드 추가 (from: 날아올 스테이지 좌표) */
  add(card, def, from) {
    const v = new CardView({ uid: card.uid, def, level: 1 }, { gems: false });
    v.card = card;
    this.cards.push(v);
    this.addChild(v);
    if (from) { const p = this.toLocal(from, this.o.dragLayer); v.position.set(p.x, p.y); v.scale.set(0.5); v.rotation = -0.4; }
    this._bind(v);
    return v;
  }

  remove(v) {
    this.cards = this.cards.filter((c) => c !== v);
    if (this.selected === v) this.selected = null;
  }

  /** 배치 계산 (index → 위치/회전) */
  slotFor(i, n) {
    const step = n > 1 ? Math.min(CW + 12, (LAYOUT.hand.w / LAYOUT.hand.scale - CW) / (n - 1)) : 0;
    const mid = (n - 1) / 2, d = i - mid;
    // 끝 카드 낙차는 상한까지만 커지고, 사이는 포물선. 회전은 0.3/n 이라 끝에서도 0.15 rad 미만
    const drop = Math.min(MAX_DROP, mid * mid * (n > 6 ? 1.5 : 4));
    return { x: d * step, y: mid ? drop * (d / mid) ** 2 : 0, r: n > 1 ? d * Math.min(0.05, 0.3 / n) : 0 };
  }

  layout(ms = 260) {
    const n = this.cards.length;
    const moves = this.cards.map((v, i) => {
      // 드래그 중이거나 드롭 직후 아직 dragLayer 에 있는 카드는 건너뜀 (되돌아올 때 다시 배치됨)
      if (v.dragging || v.parent !== this) return null;
      const s = this.slotFor(i, n);
      const sel = v === this.selected;
      this.setChildIndex(v, Math.min(i, this.children.length - 1));
      const props = { x: s.x, y: s.y - (sel ? 46 : v.hover ? 24 : 0), rotation: sel ? 0 : s.r, 'scale.x': sel ? 1.1 : 1, 'scale.y': sel ? 1.1 : 1 };
      if (!ms) { v.position.set(props.x, props.y); v.rotation = props.rotation; v.scale.set(props['scale.x']); return null; }
      return tweenTo(v, props, ms, ease.outCubic);
    });
    // 선택한 카드는 겹친 이웃에 가리지 않게 맨 위로
    if (this.selected?.parent === this) this.setChildIndex(this.selected, this.children.length - 1);
    return Promise.all(moves);
  }

  select(v) {
    this.selected = this.selected === v ? null : v;
    this.layout(180);
  }

  _bind(v) {
    v.eventMode = 'static';
    v.cursor = 'pointer';
    let press = null;
    const end = (ev) => {
      if (!press) return;
      clearTimeout(press.timer);
      const p = press;
      press = null;
      if (p.long) return;
      if (v.dragging) {
        v.dragging = false;
        const at = this.o.toStage(ev.global);
        const ok = this.o.onDrop(v, at);
        if (!ok && !v.destroyed) { // 되돌아가기
          const g = v.getGlobalPosition();
          this.addChild(v);
          const lp = this.toLocal(g);
          v.position.set(lp.x, lp.y);
          this.layout(240);
        }
      } else this.o.onTap(v);
    };
    v.on('pointerdown', (ev) => {
      if (!this.enabled) return;
      const at = this.o.toStage(ev.global);
      press = { x: at.x, y: at.y, long: false, timer: setTimeout(() => {
        if (press && !v.dragging) { press.long = true; this.o.onLongPress(v); }
      }, LONG_PRESS) };
    });
    v.on('globalpointermove', (ev) => {
      if (!press || press.long || !this.enabled) return;
      const at = this.o.toStage(ev.global);
      if (!v.dragging && Math.hypot(at.x - press.x, at.y - press.y) > DRAG_START) {
        clearTimeout(press.timer);
        v.dragging = true;
        this.selected = null;
        const dl = this.o.dragLayer;
        dl.addChild(v);
        v.rotation = 0;
        tween(120, (_t, e) => v.scale.set(1 + (0.9 - 1) * e));
        this.layout(200);
        this.o.onDragStart(v);
      }
      if (v.dragging) {
        const dx = at.x - v.x;
        v.position.set(at.x, at.y - 70);
        v.rotation = Math.max(-0.25, Math.min(0.25, dx * 0.01));
        this.o.onDragMove(v, at);
      }
    });
    // 마우스 호버: 살짝 들어올림
    v.on('pointerover', (e) => { if (e.pointerType === 'mouse' && this.enabled && !v.dragging) { v.hover = true; this.layout(120); } });
    v.on('pointerout', () => { if (v.hover) { v.hover = false; if (!v.dragging) this.layout(120); } });
    v.on('pointerup', end);
    v.on('pointerupoutside', end);
  }
}
