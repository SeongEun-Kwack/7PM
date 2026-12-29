// 매트 재질 텍스처: 나무 쟁반, 놋쇠 띠, 카드 프레임, 스탯 보석.
// 광택, 그라데이션, 반사 없이 평면 2~3톤 + 그림자 1단. Canvas 로 한 번 그려 Texture 로 캐시해 재사용한다.
import { Texture } from 'pixi.js';
import { M, V2 } from './theme.js';

/** @type {Map<string, Texture>} */
const cache = new Map();
const once = (key, draw) => {
  let t = cache.get(key);
  if (!t) { t = Texture.from(draw()); cache.set(key, t); }
  return t;
};

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
/** 밝기 조절: f>0 흰쪽, f<0 검은쪽 */
function shade(c, f) {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const m = (x) => Math.max(0, Math.min(255, Math.round(f >= 0 ? x + (255 - x) * f : x * (1 + f))));
  return (m(r) << 16) | (m(g) << 8) | m(b);
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fill(ctx, color, alpha = 1) { ctx.globalAlpha = alpha; ctx.fillStyle = hex(color); ctx.fill(); ctx.globalAlpha = 1; }

/** 고정 시드 난수 (결이 매번 같게) */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * 나무 결: 가로 널 + 결 줄무늬. 바탕 base, 결 2톤(밝게/어둡게), 널 이음매 1톤.
 * 현재 clip 영역 안에 그린다.
 */
function woodGrain(ctx, x, y, w, h, base, { plank = 96, seed = 7, vertical = false } = {}) {
  const r = rng(seed);
  ctx.fillStyle = hex(base); ctx.fillRect(x, y, w, h);
  const light = shade(base, 0.07), dark = shade(base, -0.1), seam = shade(base, -0.24);
  const L = vertical ? w : h, A = vertical ? h : w;
  for (let p = 0; p < L; p += plank) {
    // 결: 널마다 얇고 긴 줄 몇 개
    for (let k = 0; k < 5; k++) {
      const off = p + 10 + r() * (plank - 20), len = A * (0.25 + r() * 0.5), st = r() * (A - len), th = 3 + r() * 5;
      ctx.fillStyle = hex(r() < 0.5 ? light : dark);
      ctx.beginPath();
      if (vertical) ctx.roundRect(x + off, y + st, th, len, th / 2); else ctx.roundRect(x + st, y + off, len, th, th / 2);
      ctx.fill();
    }
    if (p > 0) { ctx.fillStyle = hex(seam); if (vertical) ctx.fillRect(x + p - 2, y, 4, h); else ctx.fillRect(x, y + p - 2, w, 4); }
  }
}

// ---- 보드 ------------------------------------------------------------------

/**
 * 보드 전체: 놋쇠 테 + 적(자주)/나(청록) 나무 쟁반 + 중앙 놋쇠 띠. 스테이지 좌표 그대로 그린 한 장.
 * 화면 크기가 바뀔 때마다 새로 그리므로 캐시하지 않는다. 쓰던 쪽이 tex.destroy(true) 로 지운다.
 * @param {{enemy:number[], player:number[]}} zone 쟁반 세로 범위 @param {number} width 가로
 * @returns {{tex: Texture, y: number}}
 */
export function boardTexture(zone, width) {
  const X0 = 12, X1 = width - 12, RIM = 10, SH = 8;
  const top = zone.enemy[0] - RIM, bot = zone.player[1] + RIM;
  const draw = () => {
    const [c, ctx] = canvas(Math.ceil(width), Math.ceil(bot - top + SH));
    const oy = -top;
    // 그림자 1단
    rr(ctx, X0, top + oy + SH, X1 - X0, bot - top, 38); fill(ctx, 0x000000, 0.3);
    // 놋쇠 테: 바깥 어두운 선 + 평면 놋쇠
    rr(ctx, X0, top + oy, X1 - X0, bot - top, 38); fill(ctx, M.brassEdge);
    rr(ctx, X0 + 3, top + oy + 3, X1 - X0 - 6, bot - top - 6, 35); fill(ctx, M.brass);
    // 중앙 띠: 평면 놋쇠 + 아래 그림자 1단 + 양끝 리벳
    const b0 = zone.enemy[1], b1 = zone.player[0];
    ctx.fillStyle = hex(M.brassShade); ctx.fillRect(X0 + 3, b1 - 8 + oy, X1 - X0 - 6, 8);
    for (const rx of [X0 + 24, X1 - 24]) {
      ctx.beginPath(); ctx.arc(rx, (b0 + b1) / 2 + oy + 2, 9, 0, Math.PI * 2); fill(ctx, M.brassShade);
      ctx.beginPath(); ctx.arc(rx, (b0 + b1) / 2 + oy, 9, 0, Math.PI * 2); fill(ctx, M.brassEdge);
      ctx.beginPath(); ctx.arc(rx, (b0 + b1) / 2 + oy, 6, 0, Math.PI * 2); fill(ctx, M.brassShade);
    }
    // 쟁반: 나무 결 위에 진영 색 (색을 바탕 나무에 섞어 결이 남게)
    for (const [side, [y0, y1]] of Object.entries(zone)) {
      const tint = side === 'enemy' ? M.trayEnemy : M.trayPlayer;
      const x = X0 + RIM, w = X1 - X0 - RIM * 2, h = y1 - y0;
      ctx.save();
      rr(ctx, x, y0 + oy, w, h, 28); ctx.clip();
      woodGrain(ctx, x, y0 + oy, w, h, tint, { seed: side === 'enemy' ? 11 : 23, plank: 104 });
      // 테 아래로 파인 느낌: 위쪽 안 그림자 1단
      ctx.fillStyle = hex(shade(tint, -0.3)); ctx.fillRect(x, y0 + oy, w, 8);
      ctx.restore();
    }
    return c;
  };
  return { tex: Texture.from(draw()), y: top };
}

// ---- 카드 프레임 ------------------------------------------------------------

const FRAME_COLOR = {
  unit: { body: 0xc4423f, ribbon: 0xe2735f, tail: 0x8e2430, gem: 0x8e2430 },
  building: { body: 0x7a4cae, ribbon: 0xa784cc, tail: 0x4f2a80, gem: 0x4f2a80 },
  spell: { body: 0x3e60c8, ribbon: 0x7690dc, tail: 0x25398a, gem: 0x25398a },
};

/** 그림 창 경로 (800×1120 원본 좌표, CardView WINDOW 와 같은 값) */
function windowPath(ctx, type, grow = 0) {
  const g = grow;
  ctx.beginPath();
  if (type === 'spell') {
    ctx.ellipse(400, 347.5, 294 + g, 279.5 + g, 0, 0, Math.PI * 2);
  } else if (type === 'building') {
    const pts = [[103, 645], [103, 216], [170, 216], [170, 136], [276, 136], [400, 94], [524, 136], [630, 136], [630, 216], [697, 216], [697, 645]];
    // grow: 바깥으로 g 만큼 (축 정렬 근사)
    const out = pts.map(([x, y]) => [x + Math.sign(x - 400) * g, y === 645 ? y + g : y - g]);
    out.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  } else {
    const x0 = 103 - g, x1 = 697 + g, top = 75 - g, ry = 210 + g, bottom = 645 + g;
    ctx.moveTo(x0, bottom);
    ctx.lineTo(x0, top + ry);
    ctx.ellipse(400, top + ry, (x1 - x0) / 2, ry, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(x1, bottom);
    ctx.closePath();
  }
}

/** 카드 프레임 800×1120: 매트 놋쇠 테 + 결 있는 색 몸통 + 창 + 리본 + 양피지 구획 + 위 톱니.
 * board: 보드 카드용('stats' | 'plain'). 이름 리본과 톱니 없이 양피지를 올려 아래 숫자 자리를 비운다 */
export function frameTexture(type, board = false) {
  return once(`frame:${type}:${board}`, () => {
    const col = FRAME_COLOR[type] ?? FRAME_COLOR.unit;
    const [c, ctx] = canvas(800, 1120);
    // 놋쇠 테
    rr(ctx, 0, 0, 800, 1120, 64); fill(ctx, M.brassEdge);
    rr(ctx, 7, 7, 786, 1106, 58); fill(ctx, M.brass);
    rr(ctx, 7, 1080, 786, 33, [0, 0, 58, 58]); fill(ctx, M.brassShade); // 아래 그림자 1단
    // 몸통: 세로 결 2톤
    ctx.save();
    rr(ctx, 30, 30, 740, 1054, 40); ctx.clip();
    woodGrain(ctx, 30, 30, 740, 1054, col.body, { vertical: true, plank: 1000, seed: type.length * 13 });
    ctx.restore();
    // 창 둘레 놋쇠 테 (창 바깥으로 18) + 안쪽 어두운 선
    windowPath(ctx, type, 20); fill(ctx, M.brassEdge);
    windowPath(ctx, type, 16); fill(ctx, M.brass);
    windowPath(ctx, type, 4); fill(ctx, M.brassShade);
    // 창 뚫기
    ctx.globalCompositeOperation = 'destination-out';
    windowPath(ctx, type, 0); ctx.fillStyle = '#000'; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (board) {
      rr(ctx, 60, 668, 680, 300, 30); fill(ctx, 0x6b3a12);
      rr(ctx, 68, 676, 664, 284, 24); fill(ctx, M.parchment);
      rr(ctx, 68, 676, 664, 16, [24, 24, 0, 0]); fill(ctx, shade(M.parchment, -0.08));
      if (board === 'stats') { rr(ctx, 30, 984, 740, 100, [0, 0, 40, 40]); fill(ctx, shade(col.tail, -0.5)); } // 보석 줄 바탕: 어둡게 깔아 색이 살게
      return c;
    }
    // 이름 리본: 꼬리 + 평면 띠 + 아래 그림자 1단
    ctx.fillStyle = hex(col.tail);
    ctx.beginPath(); ctx.moveTo(8, 650); ctx.lineTo(70, 650); ctx.lineTo(70, 790); ctx.lineTo(8, 790); ctx.lineTo(34, 720); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(792, 650); ctx.lineTo(730, 650); ctx.lineTo(730, 790); ctx.lineTo(792, 790); ctx.lineTo(766, 720); ctx.closePath(); ctx.fill();
    rr(ctx, 30, 636, 740, 122, 14); fill(ctx, shade(col.ribbon, -0.22));
    rr(ctx, 30, 630, 740, 112, 14); fill(ctx, col.ribbon);
    // 양피지 구획: 갈색 선 + 평면 크림
    rr(ctx, 74, 784, 652, 240, 30); fill(ctx, 0x6b3a12);
    rr(ctx, 82, 792, 636, 224, 24); fill(ctx, M.parchment);
    rr(ctx, 82, 792, 636, 16, [24, 24, 0, 0]); fill(ctx, shade(M.parchment, -0.08)); // 위쪽 안 그림자
    // 위 톱니 (레벨 자리)
    const gx = 400, gy = 55;
    ctx.fillStyle = hex(M.brassEdge);
    for (let k = 0; k < 10; k++) {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate((k / 10) * Math.PI * 2);
      ctx.beginPath(); ctx.roundRect(-11, -56, 22, 24, 5); ctx.fill(); ctx.restore();
    }
    ctx.beginPath(); ctx.arc(gx, gy, 46, 0, Math.PI * 2); fill(ctx, M.brassEdge);
    ctx.beginPath(); ctx.arc(gx, gy, 41, 0, Math.PI * 2); fill(ctx, M.brass);
    ctx.beginPath(); ctx.arc(gx, gy, 31, 0, Math.PI * 2); fill(ctx, col.gem);
    return c;
  });
}

// ---- 스탯 보석 --------------------------------------------------------------

const GEM = {
  atk: { base: V2.gemAtk, shape: 'diamond' },
  hp: { base: V2.gemHp, shape: 'heart' },
  loy: { base: V2.gemLoy, shape: 'hex' },
  spd: { base: V2.gemSpd, shape: 'circle' },
};

function gemPath(ctx, shape, s) {
  const k = 94 * s;
  ctx.beginPath();
  if (shape === 'diamond') { ctx.moveTo(0, -k); ctx.lineTo(k, 0); ctx.lineTo(0, k); ctx.lineTo(-k, 0); ctx.closePath(); }
  else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 3; ctx.lineTo(Math.cos(a) * k * 0.98, Math.sin(a) * k * 0.98); } ctx.closePath(); }
  else if (shape === 'heart') {
    const h = k * 1.12, dy = -k * 0.04;
    ctx.moveTo(0, h * 0.85 + dy);
    ctx.bezierCurveTo(-h * 1.3, dy, -h * 0.85, -h + dy, 0, -h * 0.38 + dy);
    ctx.bezierCurveTo(h * 0.85, -h + dy, h * 1.3, dy, 0, h * 0.85 + dy);
    ctx.closePath();
  } else ctx.arc(0, 0, k * 0.92, 0, Math.PI * 2);
}

/** 스탯 보석 200×200: 놋쇠 테(어두운 선 + 평면) + 보석 2톤 면 + 작은 점 하나 */
export function gemTexture(gem) {
  return once(`gem:${gem}`, () => {
    const g = GEM[gem] ?? GEM.atk;
    const [c, ctx] = canvas(200, 200);
    ctx.translate(100, 100);
    gemPath(ctx, g.shape, 1); fill(ctx, M.brassEdge);
    gemPath(ctx, g.shape, 0.92); fill(ctx, M.brass);
    gemPath(ctx, g.shape, 0.74); fill(ctx, g.base);
    // 각진 면 2톤: 왼쪽 위 절반을 밝게 (원은 왼쪽 위로 비켜 놓은 원)
    ctx.save();
    gemPath(ctx, g.shape, 0.74); ctx.clip();
    ctx.fillStyle = hex(shade(g.base, 0.2));
    ctx.beginPath();
    if (g.shape === 'circle') ctx.arc(-14, -14, 66, 0, Math.PI * 2);
    else if (g.shape === 'heart') ctx.rect(-120, -120, 120, 240);
    else if (g.shape === 'hex') { ctx.moveTo(0, 0); for (let i = 5; i <= 7; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 3; ctx.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); } ctx.closePath(); }
    else { ctx.moveTo(-120, 120); ctx.lineTo(120, -120); ctx.lineTo(-120, -120); ctx.closePath(); }
    ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(-26, -30, 8, 0, Math.PI * 2); fill(ctx, 0xffffff, 0.75); // 작은 점 하나
    return c;
  });
}
