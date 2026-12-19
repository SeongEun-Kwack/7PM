// 양 진영 보드: 전열 4 + 후열 3 슬롯. 후열 Bi 는 전열 Fi, F(i+1) 사이에 놓인다.
import { Container, Graphics } from 'pixi.js';
import { CardView, CW, CH } from './CardView.js';
import { C } from './theme.js';
import { makeText } from './ui.js';
import { tween, ease } from './tween.js';
import { pick } from './layout.js';

// 보드 좌표는 세로 기준(1080 폭)으로 저작. 가로에서는 슬롯 간격만 넓히고, 보드 전체를 RunScene 이 축소 배치한다.
const BOARD_PORTRAIT = {
  frontX: [195, 425, 655, 885],
  backX: [310, 540, 770],
  y: { enemy: { B: 352, F: 604 }, player: { F: 932, B: 1182 } },
  backScale: 0.86,
  lineY: 768,
  zoneX: 20, zoneW: 1040, // 진영 띠 · 전투선 가로 범위
  zoneE: [228, 512], zoneP: [796, 518], bottom: 1314, // 진영 띠 (y, h) · 보드 하단
};
// 가로: 후열을 전열보다 120 바깥쪽으로 어긋나게 두고(전열 사이 틈에 후열이 들어가도록 간격 372) 세로를 압축한다
const BOARD_LANDSCAPE = {
  ...BOARD_PORTRAIT,
  frontX: [-18, 354, 726, 1098],
  backX: [168, 540, 912],
  y: { enemy: { B: 345, F: 465 }, player: { F: 793, B: 913 } },
  lineY: 629,
  zoneX: -140, zoneW: 1360,
  zoneE: [228, 387], zoneP: [643, 391], bottom: 1034,
};

/** 방향이 확정된 뒤(initLayout 이후) 채워진다. setupBoardLayout() 이 멱등이므로 쓰기 전에 호출 */
export const LAYOUT = { ...BOARD_PORTRAIT };
export function setupBoardLayout() { Object.assign(LAYOUT, pick(BOARD_PORTRAIT, BOARD_LANDSCAPE)); return LAYOUT; }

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
    setupBoardLayout();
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
    const back = row === 'B';
    const sa = enemy ? 0.25 : 0.45;
    const g = new Graphics().roundRect(-CW / 2, -CH / 2, CW, CH, 18).fill({ color: back ? (enemy ? 0x1c0610 : 0x170a1c) : enemy ? 0x2a0c18 : 0x241028, alpha: back ? 0.7 : 0.55 });
    if (back) { // 후열: 점선 테두리로 전열(실선)과 형태를 구분
      const x0 = -CW / 2 + 8, y0 = -CH / 2 + 8, x1 = CW / 2 - 8, y1 = CH / 2 - 8, d = 14, gap = 9;
      for (let x = x0 + 8; x < x1 - 8; x += d + gap) { const e = Math.min(x + d, x1 - 8); g.moveTo(x, y0).lineTo(e, y0).moveTo(x, y1).lineTo(e, y1); }
      for (let y = y0 + 8; y < y1 - 8; y += d + gap) { const e = Math.min(y + d, y1 - 8); g.moveTo(x0, y).lineTo(x0, e).moveTo(x1, y).lineTo(x1, e); }
      g.stroke({ color: C.gold, width: 2, alpha: sa });
    } else g.roundRect(-CW / 2 + 8, -CH / 2 + 8, CW - 16, CH - 16, 12).stroke({ color: C.gold, width: 2, alpha: sa });
    // 빈 슬롯 장식: 작은 타원 + 행 표시
    g.ellipse(0, -10, 34, 40).stroke({ color: C.gold, width: 1.5, alpha: enemy ? 0.15 : 0.3 });
    const label = makeText(row === 'F' ? '전열' : '후열', { size: 26, bold: true, fill: C.gold });
    label.alpha = enemy ? 0.55 : 0.75;
    label.y = 58;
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
    let best = null, bestD = Infinity;
    for (const row of ['F', 'B']) {
      const n = row === 'F' ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const s = slotPos(side, row, i);
        if (Math.abs(p.x - s.x) <= (CW / 2 + 14) * s.scale && Math.abs(p.y - s.y) <= (CH / 2 + 10) * s.scale) {
          const d = (p.x - s.x) ** 2 + (p.y - s.y) ** 2; // 겹치는 후보 중 중심이 가장 가까운 슬롯
          if (d < bestD) { bestD = d; best = { row, i }; }
        }
      }
    }
    return best;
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
