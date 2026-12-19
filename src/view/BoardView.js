// 양 진영 보드: 전열 4 + 후열 3 슬롯. 후열 Bi 는 전열 Fi, F(i+1) 사이에 놓인다.
import { Container, Graphics } from 'pixi.js';
import { CardView, CW, CH } from './CardView.js';
import { C } from './theme.js';
import { makeText } from './ui.js';
import { tween, ease } from './tween.js';

export const LAYOUT = {
  frontX: [195, 425, 655, 885],
  backX: [310, 540, 770],
  y: { enemy: { B: 352, F: 604 }, player: { F: 932, B: 1182 } },
  backScale: 0.86,
  lineY: 768,
};

/** 슬롯 중심 (스테이지 좌표) */
export function slotPos(side, row, i) {
  return {
    x: row === 'F' ? LAYOUT.frontX[i] : LAYOUT.backX[i],
    y: LAYOUT.y[side][row],
    scale: row === 'F' ? 1 : LAYOUT.backScale,
  };
}

const HL = { place: C.goldLight, match: 0xfff2a0, replace: C.rose, cast: 0x9fd4ff, hover: 0xffffff };

export class BoardView extends Container {
  constructor() {
    super();
    this.slotLayer = new Container();
    this.cardLayer = new Container();
    this.addChild(this.slotLayer, this.cardLayer);
    /** side → key(row+i) → {g, hl, label} */
    this.slots = { player: {}, enemy: {} };
    /** side → key → CardView */
    this.views = { player: new Map(), enemy: new Map() };
    for (const side of ['player', 'enemy']) {
      for (const row of ['F', 'B']) {
        const n = row === 'F' ? 4 : 3;
        for (let i = 0; i < n; i++) this._makeSlot(side, row, i);
      }
    }
  }

  _makeSlot(side, row, i) {
    const p = slotPos(side, row, i);
    const c = new Container();
    c.position.set(p.x, p.y);
    c.scale.set(p.scale);
    const enemy = side === 'enemy';
    const g = new Graphics()
      .roundRect(-CW / 2, -CH / 2, CW, CH, 18).fill({ color: enemy ? 0x2a0c18 : 0x241028, alpha: 0.55 })
      .roundRect(-CW / 2 + 8, -CH / 2 + 8, CW - 16, CH - 16, 12).stroke({ color: C.gold, width: 2, alpha: enemy ? 0.25 : 0.45 });
    // 빈 슬롯 장식: 작은 타원 + 행 표시
    g.ellipse(0, -10, 34, 40).stroke({ color: C.gold, width: 1.5, alpha: enemy ? 0.15 : 0.3 });
    const label = makeText(row === 'F' ? '전열' : '후열', { size: 20, fill: C.gold });
    label.alpha = enemy ? 0.25 : 0.5;
    label.y = 60;
    const hl = new Graphics();
    c.addChild(hl, g, label);
    this.slotLayer.addChild(c);
    this.slots[side][row + i] = { c, hl, label };
  }

  viewAt(side, row, i) { return this.views[side].get(row + i); }

  /**
   * 보드 상태와 뷰를 맞춘다.
   * @param {'player'|'enemy'} side
   * @param {{F:any[],B:any[]}} board
   * @param {Record<string,any>} defs
   * @param {Map<number,any>} statMap uid → 실효 스탯(유닛)
   */
  sync(side, board, defs, statMap = new Map(), { faceUp = true } = {}) {
    const map = this.views[side];
    for (const row of ['F', 'B']) {
      board[row].forEach((s, i) => {
        const key = row + i;
        let v = map.get(key);
        if (!s) { if (v) { v.destroy({ children: true }); map.delete(key); } return; }
        const model = { uid: s.uid, def: defs[s.defId], level: s.level, stats: statMap.get(s.uid), kw: s.kw };
        if (v && v.uid === s.uid && v.def.id === s.defId) { v.update(model); return; }
        if (v) v.destroy({ children: true });
        v = new CardView(model, { faceUp });
        const p = slotPos(side, row, i);
        v.position.set(p.x, p.y);
        v.scale.set(p.scale);
        v.slot = { side, row, i };
        if (side === 'enemy') v.setGlow(C.enemy, 0.5);
        this.cardLayer.addChild(v);
        map.set(key, v);
      });
    }
    for (const [key, v] of map) {
      const row = key[0], i = +key[1];
      if (!board[row][i]) { v.destroy({ children: true }); map.delete(key); }
    }
  }

  clearSide(side) {
    for (const v of this.views[side].values()) v.destroy({ children: true });
    this.views[side].clear();
  }

  /** 하이라이트: {F0:'place', B1:'match'...} (플레이어 슬롯) */
  highlight(map = {}) {
    for (const [key, s] of Object.entries(this.slots.player)) {
      s.hl.clear();
      const kind = map[key];
      if (!kind) continue;
      const col = HL[kind];
      s.hl.roundRect(-CW / 2 - 10, -CH / 2 - 10, CW + 20, CH + 20, 24).fill({ color: col, alpha: 0.28 })
        .roundRect(-CW / 2 - 6, -CH / 2 - 6, CW + 12, CH + 12, 22).stroke({ color: col, width: 5, alpha: 0.95 });
    }
    // 카드 위 하이라이트도 보이도록 카드 글로우
    for (const [key, v] of this.views.player) v.setGlow(map[key] ? HL[map[key]] : null, 0.9);
  }

  /** 적 슬롯 하이라이트 (운명 뒤바꾸기 대상 지정). 하이라이트 없는 적 카드는 기본 글로우로 복귀 */
  highlightEnemy(map = {}) {
    for (const [key, s] of Object.entries(this.slots.enemy)) {
      s.hl.clear();
      const kind = map[key];
      if (!kind) continue;
      const col = HL[kind];
      s.hl.roundRect(-CW / 2 - 10, -CH / 2 - 10, CW + 20, CH + 20, 24).fill({ color: col, alpha: 0.28 })
        .roundRect(-CW / 2 - 6, -CH / 2 - 6, CW + 12, CH + 12, 22).stroke({ color: col, width: 5, alpha: 0.95 });
    }
    for (const [key, v] of this.views.enemy) v.setGlow(map[key] ? HL[map[key]] : C.enemy, map[key] ? 0.9 : 0.5);
  }

  /** 스테이지 좌표 p 아래의 슬롯 (기본: 플레이어 쪽) */
  slotAt(p, side = 'player') {
    for (const row of ['F', 'B']) {
      const n = row === 'F' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const s = slotPos(side, row, i);
        if (Math.abs(p.x - s.x) <= (CW / 2 + 14) * s.scale && Math.abs(p.y - s.y) <= (CH / 2 + 10) * s.scale) return { row, i };
      }
    }
    return null;
  }

  /** 스테이지 좌표 p 아래의 카드 뷰 (양 진영) */
  viewAtPoint(p) {
    for (const side of ['player', 'enemy']) {
      for (const v of this.views[side].values()) {
        const s = v.scale.x;
        if (v.visible && Math.abs(p.x - v.x) <= (CW / 2) * s && Math.abs(p.y - v.y) <= (CH / 2) * s) return v;
      }
    }
    return null;
  }

  /** 새 카드 등장: 위에서 떨어져 쿵 */
  async dropIn(v) {
    const ty = v.y, s0 = v.scale.x;
    v.y = ty - 60; v.alpha = 0; v.scale.set(s0 * 1.25);
    await tween(220, (_t, e) => { v.y = ty - 60 * (1 - e); v.alpha = e; v.scale.set(s0 * (1.25 - 0.25 * e)); }, ease.inCubic);
  }
}
