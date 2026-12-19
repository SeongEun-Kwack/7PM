// 공용 UI: 텍스트, 버튼, 패널, 리본 배너, 아이콘
import { Container, Graphics, NineSliceSprite, Sprite, Text, Ticker } from 'pixi.js';
import { getTexture, getOval } from '../assets/AssetLoader.js';
import { sfx } from '../core/sfx.js';
import { C, FONT, TITLE_FONT } from './theme.js';
import { tween, ease } from './tween.js';
import { mapPortrait } from './layout.js';

/**
 * 텍스트 생성
 * @param {string} str
 * @param {{size?:number, fill?:number, bold?:boolean, stroke?:number|null, strokeWidth?:number, align?:string,
 *   wrap?:number, anchor?:number|number[], title?:boolean, italic?:boolean, lineHeight?:number, shadow?:boolean, spacing?:number}} [o]
 */
export function makeText(str, o = {}) {
  const style = {
    fontFamily: o.title ? TITLE_FONT : FONT,
    fontSize: o.size ?? 28,
    fill: o.fill ?? C.ivory,
    fontWeight: o.bold ? '700' : '400',
    fontStyle: o.italic ? 'italic' : 'normal',
    align: o.align ?? 'center',
    letterSpacing: o.spacing ?? 0,
  };
  if (o.stroke != null) style.stroke = { color: o.stroke, width: o.strokeWidth ?? 4, join: 'round' };
  if (o.wrap) { style.wordWrap = true; style.wordWrapWidth = o.wrap; style.breakWords = true; }
  if (o.lineHeight) style.lineHeight = o.lineHeight;
  if (o.shadow) style.dropShadow = { color: 0x000000, alpha: 0.6, blur: 4, distance: 2, angle: Math.PI / 2 };
  const t = new Text({ text: str, style, resolution: 2 });
  if (Array.isArray(o.anchor)) t.anchor.set(o.anchor[0], o.anchor[1]);
  else t.anchor.set(o.anchor ?? 0.5);
  return t;
}

/** 텍스트를 maxWidth 안에 들어오도록 축소 */
export function fitText(t, maxWidth, base = 1) {
  t.scale.set(base);
  if (t.width > maxWidth) t.scale.set((base * maxWidth) / t.width);
}

/** 패널 코너 장식(약 64)과 글자가 겹치지 않는 내용 안전 여백 */
export const PANEL_PAD_X = 76, PANEL_PAD_Y = 56;

/**
 * 상아+금 9-slice 패널. p.inner = 글자를 놓아도 되는 안쪽 영역 {x, y, w, h}
 * (패널 중심 기준 오프셋: 패널 position 에 더하면 부모 좌표. 좌우 76, 상하 56 여백)
 */
export function makePanel(w, h) {
  const p = /** @type {any} */ (new NineSliceSprite({ texture: getTexture('ui:panel'), leftWidth: 64, rightWidth: 64, topHeight: 64, bottomHeight: 64 }));
  p.width = w; p.height = h;
  p.pivot.set(w / 2, h / 2);
  p.inner = { x: -w / 2 + PANEL_PAD_X, y: -h / 2 + PANEL_PAD_Y, w: Math.max(0, w - PANEL_PAD_X * 2), h: Math.max(0, h - PANEL_PAD_Y * 2) };
  return p;
}

/** 진한 와인색 반투명 판 (HUD/존 배경) */
export function darkPlate(w, h, r = 24, alpha = 0.72) {
  return new Graphics()
    .roundRect(-w / 2, -h / 2, w, h, r).fill({ color: C.wineDeep, alpha })
    .roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, r - 4).stroke({ color: C.gold, width: 2, alpha: 0.8 });
}

/**
 * 금박 버튼. 누르면 살짝 작아지고 놓으면 튀어오름. pulse(true) 로 주목 효과.
 * @returns {Container & {setLabel:(s:string)=>void, setEnabled:(b:boolean)=>void, pulse:(b:boolean)=>void, enabled:boolean}}
 */
export function makeButton(label, { width = 420, height = 112, size = 40, onTap, dark = false, variant } = {}) {
  // variant: 'primary'(금, 진행/확정) | 'secondary'(아이보리+금 외곽선, 닫기/이전/취소) | 'danger'(파괴적 동작). dark 는 secondary 의 옛 이름
  const kind = variant ?? (dark ? 'secondary' : 'primary');
  const c = /** @type {any} */ (new Container());
  const inner = new Container();
  c.addChild(inner);
  const glow = new Graphics().roundRect(-width / 2 - 12, -height / 2 - 12, width + 24, height + 24, height / 2 + 12).fill({ color: C.goldLight, alpha: 0.5 });
  glow.visible = false;
  let bg;
  if (kind === 'secondary') {
    const r = Math.min(height / 2, 36);
    bg = new Graphics().roundRect(-width / 2, -height / 2, width, height, r).fill({ color: C.ivory }).stroke({ color: C.gold, width: 4 })
      .roundRect(-width / 2 + 7, -height / 2 + 7, width - 14, height - 14, Math.max(4, r - 6)).stroke({ color: C.goldLight, width: 1.5, alpha: 0.8 });
  } else {
    bg = new NineSliceSprite({ texture: getTexture('ui:button'), leftWidth: 60, rightWidth: 60, topHeight: 50, bottomHeight: 50 });
    bg.width = width; bg.height = height; bg.pivot.set(width / 2, height / 2);
    if (kind === 'danger') bg.tint = 0xd8707e;
  }
  const txt = makeText(label, { size, bold: true, fill: kind === 'danger' ? C.ivory : C.ink, ...(kind === 'danger' ? { stroke: 0x5a1020, strokeWidth: 4 } : {}) });
  fitText(txt, width - 70);
  inner.addChild(glow, bg, txt);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = { contains: (x, y) => Math.abs(x) <= width / 2 && Math.abs(y) <= height / 2 };
  c.enabled = true;
  c.on('pointerdown', () => { if (c.enabled) inner.scale.set(0.93); });
  const up = () => { if (inner.scale.x < 1) tween(160, (_t, e) => inner.scale.set(0.93 + 0.07 * e), ease.outBack); };
  c.on('pointerup', up); c.on('pointerupoutside', up);
  c.on('pointertap', () => { if (c.enabled) { sfx.click(); onTap?.(); } });
  c.setLabel = (s) => { txt.text = s; fitText(txt, width - 70); };
  c.setEnabled = (b) => { c.enabled = b; c.alpha = b ? 1 : 0.5; c.cursor = b ? 'pointer' : 'default'; };
  let pulsing = false, phase = 0;
  const pulseTick = (tk) => {
    if (c.destroyed) return;
    phase += tk.deltaMS / 1000;
    const s = 1 + 0.045 * Math.sin(phase * 5);
    c.scale.set(s);
    glow.alpha = 0.35 + 0.35 * Math.sin(phase * 5);
  };
  c.pulse = (b) => {
    if (b === pulsing) return;
    pulsing = b; glow.visible = b;
    if (b) Ticker.shared.add(pulseTick); else { Ticker.shared.remove(pulseTick); c.scale.set(1); }
  };
  c.on('destroyed', () => Ticker.shared.remove(pulseTick));
  return c;
}

/**
 * 다시 뽑기 버튼: [다시 뽑기  (동전) 비용]. setCost(cost, affordable) 로 갱신, 부족하면 흐리게. shake() 로 거절 연출.
 * 탭 처리(골드 부족 토스트 등)는 onTap 이 맡는다.
 */
export function makeRerollButton({ onTap, width = 520 } = {}) {
  const b = /** @type {any} */ (makeButton('다시 뽑기', { width, height: 100, size: 38, onTap }));
  const label = b.children[0].children[2];
  label.x = -86;
  const chip = new Container();
  chip.position.set(width / 2 - 112, 0);
  const ci = icon('coin', 34); ci.x = -34;
  const num = makeText('', { size: 36, bold: true, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 5 });
  num.x = 18;
  chip.addChild(darkPlate(150, 60, 30, 0.92), ci, num);
  b.children[0].addChild(chip);
  b.setCost = (cost, affordable = true) => { num.text = `${cost}`; b.alpha = affordable ? 1 : 0.55; };
  b.shake = () => { const x0 = b.x; return tween(320, (t) => { b.x = x0 + Math.sin(t * Math.PI * 7) * 16 * (1 - t); }, ease.linear).then(() => { b.x = x0; }); };
  return b;
}

/** 리본 배너 (이름표). 꼬리가 접힌 로코코 리본 */
export function makeRibbon(str, { width = 420, height = 64, color = C.wine, textColor = C.goldLight, size = 32, border = C.gold } = {}) {
  const c = new Container();
  const w = width / 2, h = height / 2, tail = height * 0.7;
  const g = new Graphics();
  // 뒤쪽 꼬리
  for (const d of [-1, 1]) {
    g.poly([d * (w - 10), -h + 10, d * (w + tail), -h + 10, d * (w + tail * 0.6), 4, d * (w + tail), h + 10, d * (w - 10), h + 10])
      .fill({ color: shadeNum(color, -0.3) }).stroke({ color: border, width: 2 });
  }
  g.roundRect(-w, -h, width, height, 8).fill({ color }).stroke({ color: border, width: 3 });
  g.roundRect(-w + 7, -h + 6, width - 14, height - 12, 5).stroke({ color: border, width: 1.2, alpha: 0.7 });
  const t = makeText(str, { size, bold: true, fill: textColor });
  fitText(t, width - 40);
  c.addChild(g, t);
  /** @type {any} */ (c).label = t;
  return c;
}

export function shadeNum(color, f) {
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  const m = (x) => Math.max(0, Math.min(255, Math.round(f >= 0 ? x + (255 - x) * f : x * (1 + f))));
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

// ---- 아이콘 (Graphics, 중심 0,0 / 크기 s) -------------------------------------

export function drawIcon(g, kind, s, color) {
  const k = s / 2;
  switch (kind) {
    case 'heart':
      g.moveTo(0, k * 0.85)
        .bezierCurveTo(-k * 1.3, 0, -k * 0.85, -k * 1.0, 0, -k * 0.38)
        .bezierCurveTo(k * 0.85, -k * 1.0, k * 1.3, 0, 0, k * 0.85)
        .fill({ color: color ?? C.hp }).stroke({ color: 0x3a0c14, width: s * 0.06 });
      break;
    case 'coin':
      g.circle(0, 0, k).fill({ color: color ?? C.gold }).stroke({ color: C.goldDark, width: s * 0.07 });
      g.circle(0, 0, k * 0.68).stroke({ color: C.goldLight, width: s * 0.05 });
      break;
    case 'sword':
      g.poly([0, -k, k * 0.16, -k * 0.72, k * 0.12, k * 0.3, -k * 0.12, k * 0.3, -k * 0.16, -k * 0.72]).fill({ color: color ?? 0xe8e4dc })
        .stroke({ color: 0x30241a, width: s * 0.05 });
      g.roundRect(-k * 0.5, k * 0.28, k, k * 0.16, k * 0.06).fill({ color: C.gold }).stroke({ color: 0x30241a, width: s * 0.04 });
      g.rect(-k * 0.08, k * 0.44, k * 0.16, k * 0.4).fill({ color: C.goldDark });
      break;
    case 'gear': { // 톱니바퀴 (설정)
      const pts = [];
      for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2 - Math.PI / 32, r = (i >> 1) % 2 === 0 ? k : k * 0.78; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
      g.poly(pts).fill({ color: color ?? C.goldLight });
      g.circle(0, 0, k * 0.34).cut();
      break;
    }
    case 'clock':
      g.circle(0, 0, k).fill({ color: color ?? C.ivory }).stroke({ color: C.goldDark, width: s * 0.08 });
      g.moveTo(0, 0).lineTo(0, -k * 0.7).stroke({ color: C.ink, width: s * 0.09 });
      g.moveTo(0, 0).lineTo(k * 0.5, k * 0.15).stroke({ color: C.ink, width: s * 0.11 });
      g.circle(0, 0, k * 0.12).fill({ color: C.hp });
      break;
    case 'ribbon': // 충성도: 리본 매듭
      g.ellipse(-k * 0.45, -k * 0.2, k * 0.48, k * 0.32).fill({ color: color ?? C.loy }).stroke({ color: 0x4a1030, width: s * 0.05 });
      g.ellipse(k * 0.45, -k * 0.2, k * 0.48, k * 0.32).fill({ color: color ?? C.loy }).stroke({ color: 0x4a1030, width: s * 0.05 });
      g.poly([-k * 0.1, 0, -k * 0.5, k * 0.9, -k * 0.2, k * 0.75, 0, k * 0.95, k * 0.2, k * 0.75, k * 0.5, k * 0.9, k * 0.1, 0])
        .fill({ color: color ?? C.loy }).stroke({ color: 0x4a1030, width: s * 0.05 });
      g.circle(0, -k * 0.15, k * 0.2).fill({ color: C.goldLight });
      break;
    case 'star':
      g.star(0, 0, 5, k, k * 0.45).fill({ color: color ?? C.goldLight }).stroke({ color: C.goldDark, width: s * 0.07 });
      break;
    case 'speaker':
      g.rect(-k * 0.75, -k * 0.28, k * 0.4, k * 0.56).fill({ color: color ?? C.goldLight });
      g.poly([-k * 0.4, -k * 0.28, k * 0.1, -k * 0.7, k * 0.1, k * 0.7, -k * 0.4, k * 0.28]).fill({ color: color ?? C.goldLight });
      break;
    default:
      g.circle(0, 0, k).fill({ color: color ?? C.gold });
  }
  return g;
}

export const icon = (kind, s, color) => drawIcon(new Graphics(), kind, s, color);

/** 원형 카메오 초상 (금 테두리) */
export function makeCameo(texKey, r, ring = C.gold) {
  const c = new Container();
  const back = new Graphics().ellipse(0, 0, r + 8, r * 1.12 + 8).fill({ color: C.goldDark })
    .ellipse(0, 0, r + 5, r * 1.12 + 5).fill({ color: ring });
  const s = new Sprite(getOval(texKey));
  s.anchor.set(0.5); s.width = r * 2; s.height = r * 2.24;
  const rim = new Graphics().ellipse(0, 0, r, r * 1.12).stroke({ color: C.goldLight, width: 2 });
  c.addChild(back, s, rim);
  return c;
}

/** 짧은 안내 토스트. y 는 세로 좌표 기준이며 가로에서는 mapPortrait 로 옮긴다 */
export function toast(parent, str, py = 1300) {
  const { x: tx, y } = mapPortrait(540, py);
  // 부모당 토스트는 하나만: 같은 문구면 무시, 다른 문구면 이전 것을 바로 치운다
  const cur = parent._toast;
  if (cur && !cur.c.destroyed) {
    if (cur.str === str) return;
    cur.c.destroy({ children: true });
  }
  const c = new Container();
  parent._toast = { c, str };
  const t = makeText(str, { size: 32, bold: true, fill: C.goldLight });
  const w = Math.max(360, t.width + 70);
  c.addChild(darkPlate(w, 76, 38, 0.9), t);
  c.position.set(tx, y);
  c.alpha = 0;
  parent.addChild(c);
  tween(200, (_t, e) => { c.alpha = e; c.y = y + 20 * (1 - e); }, ease.outCubic)
    .then(() => new Promise((r) => setTimeout(r, 1300)))
    .then(() => tween(300, (_t, e) => { c.alpha = 1 - e; }))
    .then(() => { if (!c.destroyed) c.destroy({ children: true }); });
}

/** 패널 우상단 X 닫기 버튼 (시각 64, 히트 124). 위치는 호출부가 정한다 */
export function makeCloseX(onTap, { visual = 64, hit = 124 } = {}) {
  const c = new Container();
  const r = visual / 2, a = r * 0.42;
  const g = new Graphics().circle(0, 0, r).fill({ color: C.wine }).stroke({ color: C.gold, width: 3 })
    .moveTo(-a, -a).lineTo(a, a).moveTo(a, -a).lineTo(-a, a).stroke({ color: C.goldLight, width: 5, cap: 'round' });
  c.addChild(g);
  c.eventMode = 'static'; c.cursor = 'pointer';
  c.hitArea = { contains: (x, y) => Math.abs(x) <= hit / 2 && Math.abs(y) <= hit / 2 };
  c.on('pointerdown', () => c.scale.set(0.9));
  const up = () => c.scale.set(1);
  c.on('pointerup', up); c.on('pointerupoutside', up);
  c.on('pointertap', () => { sfx.click(); onTap?.(); });
  return c;
}
