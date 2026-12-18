// 손패: 부채꼴 배치(장수 무제한, 많으면 겹침). 드래그 · 탭 선택 · 길게 눌러 확대 보기
import { Container } from 'pixi.js';
import { CardView, CW } from './CardView.js';
import { tween, ease } from './tween.js';
import { pick } from './layout.js';

export const HAND_Y = 1548;
/** 손패 홈 위치/배율/폭 (가로: 보드 아래 중앙 띠, 카드 약간 축소). 숨김 y 는 화면 밖 */
export const handHome = () => pick({ x: 540, y: HAND_Y, scale: 1, hideY: 2150, maxW: 1000 }, { x: 960, y: 930, scale: 0.88, hideY: 1250, maxW: 1100 });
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
    this.home = handHome();
    this.position.set(this.home.x, this.home.y);
    this.scale.set(this.home.scale);
    /** @type {CardView[]} */
    this.cards = [];
    this.selected = null;
    this.enabled = true;
  }

  /** 카드 추가 (from: 날아올 스테이지 좌표) */
  add(card, def, from) {
    const v = new CardView({ uid: card.uid, def, level: 1 });
    v.card = card;
    this.cards.push(v);
    this.addChild(v);
    if (from) { const p = this.toLocal(from, this.o.dragLayer); v.position.set(p.x, p.y); v.scale.set(0.5); v.rotation = -0.4; }
    this._bind(v);
    return v;
  }

  /** 이 카드에 걸린 배치 트윈을 멈춘다 (새 트윈·드래그·외부 연출과 싸우지 않게) */
  stopLayout(v) { v._layoutId = (v._layoutId ?? 0) + 1; }

  /** 배치 트윈: 카드당 하나만 살아 있고, 새로 걸면 이전 것은 멈춘다 */
  _move(v, props, ms) {
    this.stopLayout(v);
    const id = v._layoutId;
    const from = { x: v.x, y: v.y, r: v.rotation, s: v.scale.x };
    return tween(ms, (_t, e) => {
      if (v._layoutId !== id || v.destroyed) return;
      v.position.set(from.x + (props.x - from.x) * e, from.y + (props.y - from.y) * e);
      v.rotation = from.r + (props.rotation - from.r) * e;
      v.scale.set(from.s + (props.scale - from.s) * e);
    }, ease.outCubic);
  }

  /** 손패에서 뺀 카드(버림·사용 연출로 날아가는 중)는 더 이상 입력을 받지 않는다 */
  remove(v) {
    this.stopLayout(v);
    v.eventMode = 'none';
    v.hover = false;
    this.cards = this.cards.filter((c) => c !== v);
    if (this.selected === v) this.selected = null;
  }

  /** 배치 계산 (index → 위치/회전) */
  slotFor(i, n) {
    const step = n > 1 ? Math.min(CW + 12, (this.home.maxW - CW) / (n - 1)) : 0;
    const mid = (n - 1) / 2, d = i - mid;
    return { x: d * step, y: Math.abs(d) * Math.abs(d) * (n > 6 ? 1.5 : 4), r: n > 1 ? d * Math.min(0.05, 0.3 / n) : 0 };
  }

  layout(ms = 260) {
    const n = this.cards.length;
    return Promise.all(this.cards.map((v, i) => {
      // 드래그 중이거나 드롭 직후 아직 dragLayer 에 있는 카드는 건너뜀 (되돌아올 때 다시 배치됨)
      if (v.dragging || v.parent !== this) return null;
      const s = this.slotFor(i, n);
      const sel = v === this.selected;
      this.setChildIndex(v, Math.min(i, this.children.length - 1));
      const props = { x: s.x, y: s.y - (sel ? 46 : v.hover ? 24 : 0), rotation: sel ? 0 : s.r, scale: sel ? 1.1 : 1 };
      if (!ms) { this.stopLayout(v); v.position.set(props.x, props.y); v.rotation = props.rotation; v.scale.set(props.scale); return null; }
      return this._move(v, props, ms);
    }));
  }

  select(v) {
    if (v && !this.cards.includes(v)) return; // 이미 손패에서 빠진 카드 (부모가 dragLayer 라 setChildIndex 불가)
    this.selected = this.selected === v ? null : v;
    if (this.selected) this.setChildIndex(this.selected, this.children.length - 1);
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
      } else if (this.cards.includes(v)) this.o.onTap(v);
    };
    v.on('pointerdown', (ev) => {
      if (!this.enabled || !this.cards.includes(v)) return;
      const at = this.o.toStage(ev.global);
      press = { x: at.x, y: at.y, long: false, timer: setTimeout(() => {
        if (press && !v.dragging && this.cards.includes(v)) { press.long = true; this.o.onLongPress(v); }
      }, LONG_PRESS) };
    });
    v.on('globalpointermove', (ev) => {
      if (!press || press.long || !this.enabled || (!v.dragging && !this.cards.includes(v))) return;
      const at = this.o.toStage(ev.global);
      if (!v.dragging && Math.hypot(at.x - press.x, at.y - press.y) > DRAG_START) {
        clearTimeout(press.timer);
        v.dragging = true;
        this.stopLayout(v); // 날아오는 중이던 카드도 손가락을 따르게
        this.selected = null;
        const dl = this.o.dragLayer;
        dl.addChild(v);
        v.rotation = 0;
        const s0 = this.home.scale, s1 = this.home.scale === 1 ? 0.9 : 0.8; // 끌 때 살짝 축소 (가로는 손패 배율에서 출발)
        tween(120, (_t, e) => v.scale.set(s0 + (s1 - s0) * e));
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
