// 공용 UI: 텍스트, 버튼, 패널, 리본 배너, 아이콘
import { Container, FillGradient, Graphics, Sprite, Text, Ticker } from 'pixi.js';
import { getTexture, getOval } from '../assets/AssetLoader.js';
import { sfx } from '../core/sfx.js';
import { C, DUO, M, FONT, TITLE_FONT } from './theme.js';
import { tween, ease } from './tween.js';

/**
 * 텍스트 생성
 * @param {string} str
 * @param {{size?:number, fill?:number, bold?:boolean, stroke?:number|null, strokeWidth?:number, align?:string,
 *   wrap?:number, anchor?:number|number[], title?:boolean, italic?:boolean, lineHeight?:number, shadow?:boolean, spacing?:number}} [o]
 */
/**
 * 화면 선명도 설정. main.js 의 fit() 이 스테이지 배율 × 기기 픽셀 비로 갱신한다.
 * 글자 텍스처를 실제 화면 픽셀 수에 맞게 만들면 축소될 때 깨지지 않는다 (너무 크게 만들면 축소 과정에서 계단이 생긴다)
 */
export const RENDER = { textRes: 2 };

export function makeText(str, o = {}) {
  const style = {
    fontFamily: o.title ? TITLE_FONT : FONT,
    fontSize: o.size ?? 28,
    fill: o.fill ?? C.ivory,
    fontWeight: '400', // Jua는 굵기 하나. 가짜 굵게·기울임은 번져 보여서 쓰지 않는다 (bold/italic 인자는 무시)
    fontStyle: 'normal',
    align: o.align ?? 'center',
    letterSpacing: o.spacing ?? 0,
  };
  if (o.stroke != null) style.stroke = { color: o.stroke, width: o.strokeWidth ?? 4, join: 'round' };
  if (o.wrap) { style.wordWrap = true; style.wordWrapWidth = o.wrap; style.breakWords = true; }
  if (o.lineHeight) style.lineHeight = o.lineHeight;
  if (o.shadow) style.dropShadow = { color: 0x000000, alpha: 0.35, blur: 0, distance: 4, angle: Math.PI / 2 }; // 번짐 없는 1단 그림자
  const t = new Text({ text: str, style, resolution: RENDER.textRes });
  if (Array.isArray(o.anchor)) t.anchor.set(o.anchor[0], o.anchor[1]);
  else t.anchor.set(o.anchor ?? 0.5);
  return t;
}

/** 텍스트를 maxWidth 안에 들어오도록 축소 */
export function fitText(t, maxWidth, base = 1) {
  t.scale.set(base);
  if (t.width > maxWidth) t.scale.set((base * maxWidth) / t.width);
}

/** 받침 색: 몸통 색에서 아랫면 색을 만든다. 버튼·패널·이름표·초상 테가 모두 이 함수를 쓴다 */
// 규칙: HSL에서 명도를 비율로 낮추고(밝은 색은 덜), 진한 색은 채도를 조금 올리고, 색상을 6° 옮긴다.
// 노랑 → 주황 받침, 초록 → 연두 받침처럼 탁해지지 않고 같은 색 계열로 진해진다.
export function lipOf(color) {
  const [h, s, l] = toHsl(color);
  if (s === 0) return fromHsl(0, 0, l * (l > 0.85 ? 0.88 : 0.72)); // 무채색은 색을 더하지 않는다
  const l2 = l * (l > 0.85 ? 0.88 : 0.75);          // 비율로 낮춰 어두운 남색이 검정이 되지 않게
  const s2 = l > 0.7 ? s : Math.min(1, s + 0.08);   // 옅은 색에 채도를 더하면 형광이 된다
  return fromHsl((h + 354) % 360, s2, l2);
}

function toHsl(c) {
  const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

/**
 * 받침 있는 둥근 면 (듀오링고풍의 기본 단위). 중심 0,0. 받침은 아래로 lip 만큼 튀어나온다.
 * @param {number} w @param {number} h @param {{color?:number, lip?:number, depth?:number, r?:number, alpha?:number}} [o]
 */
export function duoSlab(w, h, { color = DUO.card[0], lip, depth = 8, r = 28, alpha = 1 } = {}) {
  const g = new Graphics();
  g.roundRect(-w / 2, -h / 2 + depth, w, h, r).fill({ color: lip ?? lipOf(color), alpha });
  g.roundRect(-w / 2, -h / 2, w, h, r).fill({ color, alpha });
  return g;
}

/**
 * 받침 없는 평면 면 + 그림자 1단. 누를 수 없는 것(패널, 상태판, 배너, 이름표)은 이것을 쓴다.
 * 규칙: 받침(lip)은 누를 수 있는 것에만 (리뷰 P0).
 */
export function flatSlab(w, h, { color = M.panel, r = 28, alpha = 1, shadow = 6 } = {}) {
  const g = new Graphics();
  if (shadow > 0) g.roundRect(-w / 2, -h / 2 + shadow, w, h, r).fill({ color: M.shadow, alpha: 0.3 * alpha });
  g.roundRect(-w / 2, -h / 2, w, h, r).fill({ color, alpha });
  return g;
}

/** 둥근 사각형을 점선 경로로 그린다. 뒤에 stroke() 를 붙여 쓴다. 한 바퀴에 점선이 딱 떨어지게 간격을 맞춘다 */
export function dashedRoundRect(g, x, y, w, h, r, dash = 20, gap = 14) {
  const sides = [w - 2 * r, h - 2 * r, w - 2 * r, h - 2 * r];
  const arc = (Math.PI / 2) * r;
  const total = sides[0] * 2 + sides[1] * 2 + arc * 4;
  const at = (d) => { // 윗변 왼쪽 끝에서 시계 방향으로 d 만큼 간 점
    const corners = [[x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r], [x + r, y + r]];
    const starts = [[x + r, y, 1, 0], [x + w, y + r, 0, 1], [x + w - r, y + h, -1, 0], [x, y + h - r, 0, -1]];
    d %= total;
    for (let i = 0; i < 4; i++) {
      const [sx, sy, dx, dy] = starts[i];
      if (d <= sides[i]) return [sx + dx * d, sy + dy * d];
      d -= sides[i];
      if (d <= arc) { const a = -Math.PI / 2 + (i * Math.PI) / 2 + d / r; return [corners[i][0] + r * Math.cos(a), corners[i][1] + r * Math.sin(a)]; }
      d -= arc;
    }
    return [x + r, y];
  };
  const n = Math.round(total / (dash + gap)), step = total / n, len = (step * dash) / (dash + gap);
  for (let k = 0; k < n; k++) {
    g.moveTo(...at(k * step));
    for (let j = 1; j <= 6; j++) g.lineTo(...at(k * step + (len * j) / 6));
  }
  return g;
}

/** 정보 패널: 따뜻한 흰 면 + 그림자 1단 (받침 없음) */
export function makePanel(w, h) {
  return flatSlab(w, h, { color: M.panel, r: 36, shadow: 10 });
}

/** 짙은 남색 판 (HUD/상태판/존 배경). 테두리, 받침 없이 면 + 그림자 1단 */
export function darkPlate(w, h, r = 24, alpha = 0.72) {
  return flatSlab(w, h, { color: DUO.surface[0], r, alpha: Math.min(1, alpha + 0.2), shadow: 5 });
}

/** 씬 바탕: 남색 세로 그라데이션 + 옅은 물방울 무늬 (ui:bg 이미지 대신) */
export function makeBackdrop(w = 1080, h = 1920) {
  const c = new Container();
  c.label = 'backdrop'; // 겹침 검사에서 바탕으로 취급
  const grad = new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: DUO.bgTop }, { offset: 1, color: DUO.bg }] });
  c.addChild(new Graphics().rect(0, 0, w, h).fill(grad));
  const dots = new Graphics();
  for (let y = 60, row = 0; y < h; y += 120, row++) {
    for (let x = row % 2 ? 120 : 60; x < w; x += 120) dots.circle(x, y, 6);
  }
  dots.fill({ color: 0xffffff, alpha: 0.035 });
  c.addChild(dots);
  return c;
}

/** 버튼 색: [몸통, 받침, 글자]. 초록은 화면의 주 행동 하나에만, 보조는 매트 놋쇠, 남색은 가장 낮은 위계 */
const BTN_TONE = {
  green: [DUO.green[0], DUO.green[1], 0xffffff],
  brass: [M.brass, M.brassShade, M.brassText],
  navy: [DUO.surface[0], DUO.surface[1], 0xffffff],
};

/**
 * 받침 버튼. 누르면 몸통이 받침 높이만큼 내려앉고, 놓으면 올라온다. pulse(true) 로 주목 효과.
 * 기본은 초록(주 행동), dark 는 매트 놋쇠(보조). tone 으로 직접 고를 수 있다 ('green'|'brass'|'navy').
 * 광택 띠 없이 평면 면 + 받침 1단 (매트).
 * @returns {Container & {setLabel:(s:string)=>void, setEnabled:(b:boolean)=>void, pulse:(b:boolean)=>void, enabled:boolean}}
 */
export function makeButton(label, { width = 420, height = 112, size = 40, onTap, dark = false, tone } = {}) {
  const c = /** @type {any} */ (new Container());
  const inner = new Container();
  c.addChild(inner);
  const DEPTH = 10;
  const [body, lip, ink] = BTN_TONE[tone ?? (dark ? 'brass' : 'green')] ?? BTN_TONE.green;
  const glow = new Graphics().roundRect(-width / 2 - 12, -height / 2 - 12, width + 24, height + 24 + DEPTH, 34).fill({ color: C.gold, alpha: 0.5 });
  glow.visible = false;
  const bg = new Container();
  const lipG = new Graphics().roundRect(-width / 2, -height / 2 + DEPTH, width, height, 28).fill({ color: lip });
  const face = new Container();
  face.addChild(new Graphics().roundRect(-width / 2, -height / 2, width, height, 28).fill({ color: body })); // 평면 (광택 띠 없음)
  bg.addChild(lipG, face);
  const txt = makeText(label, { size, fill: ink, shadow: false });
  fitText(txt, width - 70);
  inner.addChild(glow, bg, txt);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = { contains: (x, y) => Math.abs(x) <= width / 2 && y >= -height / 2 && y <= height / 2 + DEPTH };
  c.enabled = true;
  const press = (down) => { face.y = down ? DEPTH : 0; txt.y = down ? DEPTH : 0; };
  c.on('pointerdown', () => { if (c.enabled) press(true); });
  const up = () => { if (face.y > 0) { press(false); tween(160, (_t, e) => inner.scale.set(1.04 - 0.04 * e), ease.outBack); } };
  c.on('pointerup', up); c.on('pointerupoutside', up);
  c.on('pointertap', () => { if (c.enabled) { sfx.click(); onTap?.(); } });
  c.setLabel = (s) => { txt.text = s; fitText(txt, width - 70); };
  // 비활성: 회색 면 (듀오링고의 잠긴 버튼처럼), 투명도는 그대로
  c.setEnabled = (b) => { c.enabled = b; bg.tint = b ? 0xffffff : 0x8a93a8; txt.alpha = b ? 1 : 0.7; c.cursor = b ? 'pointer' : 'default'; };
  let pulsing = false, phase = 0;
  const pulseTick = (tk) => {
    if (c.destroyed) return;
    phase += tk.deltaMS / 1000;
    const s = 1 + 0.035 * Math.sin(phase * 5);
    c.scale.set(s);
    glow.alpha = 0.3 + 0.3 * Math.sin(phase * 5);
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
  const b = /** @type {any} */ (makeButton('다시 뽑기', { width, height: 100, size: 38, dark: true, onTap })); // 보조 행동
  const label = b.children[0].children[2];
  label.x = -86;
  const chip = new Container();
  chip.position.set(width / 2 - 112, 0);
  const ci = icon('coin', 34); ci.x = -34;
  const num = makeText('', { size: 36, fill: C.goldLight });
  num.x = 18;
  chip.addChild(flatSlab(150, 60, { color: M.brassEdge, r: 30, shadow: 0 }), ci, num); // 놋쇠 버튼 위 갈색 홈
  b.children[0].addChild(chip);
  b.setCost = (cost, affordable = true) => { num.text = `${cost}`; b.alpha = affordable ? 1 : 0.6; };
  b.shake = () => { const x0 = b.x; return tween(320, (t) => { b.x = x0 + Math.sin(t * Math.PI * 7) * 16 * (1 - t); }, ease.linear).then(() => { b.x = x0; }); };
  return b;
}

/**
 * 이름표, 제목, 배너: 받침 없는 평면 알약 + 그림자 1단 (누를 수 없으니 버튼과 모양을 나눈다).
 * 색을 주지 않으면 매트 나무 명판 (평면 + 결 2톤). border 인자는 호환용으로 받고 쓰지 않는다
 */
export function makeRibbon(str, { width = 420, height = 64, color, textColor = 0xffffff, size = 32, border: _border } = {}) {
  const c = new Container();
  const wood = color == null;
  const g = flatSlab(width, height, { color: wood ? M.wood : color, r: height / 2, shadow: Math.max(4, Math.round(height * 0.08)) });
  if (wood) { // 나무 결: 가로로 긴 줄 2개 (밝게, 어둡게)
    const th = Math.max(3, height * 0.06); // 글자와 겹치지 않게 양끝에만
    g.roundRect(-width / 2 + height * 0.45, -height * 0.26, width * 0.14, th, 3).fill({ color: M.woodLight })
      .roundRect(width / 2 - height * 0.45 - width * 0.12, height * 0.2, width * 0.12, th, 3).fill({ color: M.woodDark });
  }
  const t = makeText(str, wood ? { size, fill: textColor, stroke: M.woodDark, strokeWidth: Math.max(4, size * 0.12) } : { size, fill: textColor });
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
        .fill({ color: color ?? C.hp });
      break;
    case 'coin':
      g.circle(0, 0, k).fill({ color: C.goldDark });
      g.circle(0, -k * 0.08, k * 0.92).fill({ color: color ?? C.gold });
      g.circle(0, -k * 0.08, k * 0.55).fill({ color: C.goldLight, alpha: 0.7 });
      break;
    case 'sword':
      g.poly([0, -k, k * 0.16, -k * 0.72, k * 0.12, k * 0.3, -k * 0.12, k * 0.3, -k * 0.16, -k * 0.72]).fill({ color: color ?? 0xe8e4dc })
        ;
      g.roundRect(-k * 0.5, k * 0.28, k, k * 0.16, k * 0.06).fill({ color: C.gold });
      g.rect(-k * 0.08, k * 0.44, k * 0.16, k * 0.4).fill({ color: C.goldDark });
      break;
    case 'clock':
      g.circle(0, 0, k).fill({ color: color ?? C.ivory }).stroke({ color: C.goldDark, width: s * 0.08 });
      g.moveTo(0, 0).lineTo(0, -k * 0.7).stroke({ color: C.ink, width: s * 0.09 });
      g.moveTo(0, 0).lineTo(k * 0.5, k * 0.15).stroke({ color: C.ink, width: s * 0.11 });
      g.circle(0, 0, k * 0.12).fill({ color: C.hp });
      break;
    case 'ribbon': // 충성도: 리본 매듭
      g.ellipse(-k * 0.45, -k * 0.2, k * 0.48, k * 0.32).fill({ color: color ?? C.loy });
      g.ellipse(k * 0.45, -k * 0.2, k * 0.48, k * 0.32).fill({ color: color ?? C.loy });
      g.poly([-k * 0.1, 0, -k * 0.5, k * 0.9, -k * 0.2, k * 0.75, 0, k * 0.95, k * 0.2, k * 0.75, k * 0.5, k * 0.9, k * 0.1, 0])
        .fill({ color: color ?? C.loy });
      g.circle(0, -k * 0.15, k * 0.2).fill({ color: C.goldLight });
      break;
    case 'star':
      g.star(0, 0, 5, k, k * 0.45).fill({ color: color ?? C.gold });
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

/** 타원 초상: 매트 놋쇠 액자 (어두운 바깥 선 + 평면 테) + 그림자 1단. 누를 수 없으니 받침 없음 */
export function makeCameo(texKey, r, ring = M.brass) {
  const c = new Container();
  if (ring === C.gold) ring = M.brass; // 예전 금색 지정도 매트 놋쇠로
  const ry = r * 1.12, t = Math.max(6, r * 0.09), e = Math.max(2, t * 0.35);
  const back = new Graphics()
    .ellipse(0, t * 0.7, r + t + e, ry + t + e).fill({ color: M.shadow, alpha: 0.3 })
    .ellipse(0, 0, r + t + e, ry + t + e).fill({ color: ring === M.brass ? M.brassEdge : lipOf(ring) })
    .ellipse(0, 0, r + t, ry + t).fill({ color: ring });
  const s = new Sprite(getOval(texKey));
  s.anchor.set(0.5); s.width = r * 2; s.height = r * 2.24;
  c.addChild(back, s);
  return c;
}

/** 짧은 안내 토스트 */
export function toast(parent, str, y = 1300) {
  const c = new Container();
  const t = makeText(str, { size: 32, fill: 0xffffff });
  const w = Math.max(360, t.width + 70);
  c.addChild(flatSlab(w, 76, { color: DUO.surface[0], r: 38, shadow: 6 }), t);
  c.position.set(540, y);
  c.alpha = 0;
  parent.addChild(c);
  tween(200, (_t, e) => { c.alpha = e; c.y = y + 20 * (1 - e); }, ease.outCubic)
    .then(() => new Promise((r) => setTimeout(r, 1300)))
    .then(() => tween(300, (_t, e) => { c.alpha = 1 - e; }))
    .then(() => c.destroy({ children: true }));
}
