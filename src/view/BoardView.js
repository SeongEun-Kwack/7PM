// 양 진영 보드: 전열 4 + 후열 3 슬롯. 후열 Bi 는 전열 Fi, F(i+1) 사이에 놓인다.
import { Container, Graphics, Sprite } from 'pixi.js';
import { CardView, CW, CH } from './CardView.js';
import { C, M } from './theme.js';
import { boardTexture } from './matteArt.js';
import { makeText, shadeNum } from './ui.js';
import { tween, ease } from './tween.js';
import { LAYOUT, slotPos } from './layout.js';

const HL = { place: C.goldLight, match: 0xfff2a0, replace: C.rose, cast: 0x9fd4ff, hover: 0xffffff };

export class BoardView extends Container {
  constructor() {
    super();
    // 나무 쟁반(적 자주, 나 청록) + 놋쇠 테 + 중앙 놋쇠 띠: 한 장의 텍스처 (한 번 그려 재사용)
    this.tray = new Sprite();
    this.slotLayer = new Container();
    this.cardLayer = new Container();
    this.addChild(this.tray, this.slotLayer, this.cardLayer);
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
    this.layout();
  }

  /** 화면 크기에 맞춰 쟁반, 칸, 놓인 카드를 제자리로 */
  layout() {
    const old = this.trayTex, { tex, y } = boardTexture(LAYOUT.zone, LAYOUT.tray.w);
    this.tray.texture = this.trayTex = tex;
    this.tray.position.set(LAYOUT.tray.x, y);
    old?.destroy(true);
    for (const [side, map] of Object.entries(this.slots)) {
      for (const [key, { c }] of Object.entries(map)) { const p = slotPos(side, key[0], +key[1]); c.position.set(p.x, p.y); c.scale.set(p.scale); }
    }
    for (const [side, map] of Object.entries(this.views)) {
      for (const v of map.values()) { // 전투 중에는 옮겨 간 자리(side, slotRow)가 우선
        const p = v.slotRow ? slotPos(v.side === 'A' ? 'player' : 'enemy', v.slotRow, v.slotI) : slotPos(side, v.slot.row, v.slot.i);
        v.position.set(p.x, p.y); v.scale.set(p.scale);
      }
    }
  }

  destroy(o) { super.destroy(o); this.trayTex?.destroy(true); this.trayTex = null; }

  _makeSlot(side, row, i) {
    const c = new Container();
    const enemy = side === 'enemy';
    // 빈 슬롯: 테두리 없이 쟁반보다 한 단 어두운 홈. 위쪽 안 그림자 1단으로 파인 느낌
    const base = shadeNum(enemy ? M.trayEnemy : M.trayPlayer, -0.28);
    const g = new Graphics()
      .roundRect(-CW / 2, -CH / 2, CW, CH, 24).fill({ color: shadeNum(base, -0.35) })
      .roundRect(-CW / 2, -CH / 2 + 10, CW, CH - 10, 24).fill({ color: base });
    const label = makeText(row === 'F' ? '전열' : '후열', { size: 22, fill: 0xffffff });
    label.alpha = enemy ? 0.18 : 0.3;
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
        v = new CardView(model, { faceUp, board: true });
        const p = slotPos(side, row, i);
        v.position.set(p.x, p.y);
        v.scale.set(p.scale);
        v.slot = { side, row, i };
        v.fitRow();
        if (side === 'enemy') v.setGlow(C.enemy, 0.5);
        this.cardLayer.addChild(v);
        map.set(key, v);
      });
    }
    for (const [key, v] of map) {
      const row = key[0], i = +key[1];
      if (!board[row][i]) { v.destroy({ children: true }); map.delete(key); }
    }
    this._syncLabels(side);
  }

  /** 카드가 놓인 칸의 '전열/후열' 글자는 숨긴다 (카드 밑에 깔린 글자 = 겹침) */
  _syncLabels(side) {
    for (const [key, s] of Object.entries(this.slots[side])) s.label.visible = !this.views[side].has(key);
  }

  clearSide(side) {
    for (const v of this.views[side].values()) v.destroy({ children: true });
    this.views[side].clear();
    this._syncLabels(side);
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
