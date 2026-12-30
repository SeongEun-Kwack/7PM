// 주문 연출: 대상 카드가 보드에서 떠올라 상세 보기처럼 커지고, 바뀐 값이 숫자로 오른다. 끝나면 제자리로 돌아간다.
import { Container, Graphics, Sprite } from 'pixi.js';
import { getIcon } from '../assets/AssetLoader.js';
import { KEYWORDS } from '../data/keywords.js';
import { auraText } from '../logic/stats.js';
import { format } from '../core/bignum.js';
import { sfx } from '../core/sfx.js';
import { C, DUO, M } from './theme.js';
import { makeText, fitText, flatSlab } from './ui.js';
import { modal } from './overlays.js';
import { CardView, CH, MEDALS } from './CardView.js';
import { Fx } from './fx.js';
import { V, overlayY } from './layout.js';
import { tween, wait, ease } from './tween.js';

const UP = 0x8df04a, DOWN = 0xff9a8a, SPELL_BLUE = 0x3f63c9;
const STATS = ['atk', 'speed', 'loyalty', 'hp'];
const CENTER = 900;

/** 바뀐 값 목록. 0 인 것은 뺀다 */
export function diffStats(before, after) {
  if (!before || !after) return { stats: [], kws: [] };
  const stats = STATS.map((key) => ({ key, from: before[key], to: after[key] })).filter((d) => d.from !== d.to);
  const kws = Object.keys(after.kw).filter((k) => KEYWORDS[k] && after.kw[k] !== before.kw[k])
    .map((k) => ({ k, add: after.kw[k] - (before.kw[k] ?? 0) }));
  return { stats, kws };
}

/** 아이콘이 붙는 알약 (얻은 키워드, 짧은 결과) */
function pill(text, iconName) {
  const c = new Container(), t = makeText(text, { size: 36, fill: 0xffffff, anchor: [0, 0.5] });
  const w = t.width + (iconName ? 100 : 56);
  c.addChild(flatSlab(w, 68, { color: DUO.surface[0], r: 34 }));
  if (iconName) { const s = new Sprite(getIcon(iconName)); s.anchor.set(0.5); s.width = s.height = 56; s.x = -w / 2 + 38; c.addChild(s); }
  t.x = -w / 2 + (iconName ? 74 : 28);
  c.addChild(t);
  c.w = w;
  return c;
}

/** 모서리를 깎은 판의 꼭짓점 (중심 0,0) */
const cut = (w, h, k) => [-w / 2 + k, -h / 2, w / 2 - k, -h / 2, w / 2, 0, w / 2 - k, h / 2, -w / 2 + k, h / 2, -w / 2, 0];

/** 네 갈래 반짝임 */
function sparkle(g, x, y, r) {
  const d = r * 0.26;
  return g.poly([x, y - r, x + d, y - d, x + r, y, x + d, y + d, x, y + r, x - d, y + d, x - r, y, x - d, y - d]).fill({ color: C.goldLight });
}

/** 머리말: 놋쇠 테를 두른 남청색 '주문 발동' 패, 그 아래에 크게 '{주문}!'. name 은 튀어나오는 큰 글자 */
function spellHeader(spellName) {
  const c = new Container(), g = new Graphics(), W = 390, H = 76;
  g.poly(cut(W, H, 36).map((v, i) => (i % 2 ? v + 7 : v))).fill({ color: M.shadow, alpha: 0.3 })
    .poly(cut(W, H, 36)).fill({ color: M.brassEdge })
    .poly(cut(W - 10, H - 10, 32)).fill({ color: M.brass })
    .poly(cut(W - 28, H - 24, 25)).fill({ color: SPELL_BLUE });
  for (const side of [-1, 1]) {
    sparkle(g, side * (W / 2 + 40), 0, 24);
    sparkle(g, side * (W / 2 + 74), -24, 12);
    sparkle(g, side * (W / 2 - 60), 0, 13);
  }
  const label = makeText('주문 발동', { size: 40, fill: 0xffffff, stroke: 0x12081a, strokeWidth: 7 });
  const name = new Container(), t = makeText(`${spellName}!`, { size: 92, fill: 0xffffff, stroke: 0x12081a, strokeWidth: 14 });
  fitText(t, 960);
  name.addChild(t);
  name.y = 100;
  name.alpha = 0;
  c.addChild(g, label, name);
  c.pop = () => tween(220, (_t, e) => { name.scale.set(0.5 + 0.5 * e); name.alpha = Math.min(1, e * 2); }, ease.outBack);
  return c;
}

/** 카드 수에 따른 자리와 크기: 1장은 크게, 많으면 4장씩 두 줄 */
export function places(n) {
  const rows = n <= 4 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
  const cols = rows[0], scale = [0, 2.05, 1.95, 1.45, 1.12][cols], gapX = 200 * scale + (cols === 2 ? 60 : 34), gapY = CH * scale + 130;
  return rows.flatMap((k, r) => Array.from({ length: k }, (_, i) => ({ x: 540 + (i - (k - 1) / 2) * gapX, y: CENTER + (r - (rows.length - 1) / 2) * gapY, scale })));
}

/**
 * @param {Container} layer 선택 창 레이어
 * @param {{ title:string, note?:string, doomed?:Item, items:Item[], onApply?:()=>void }} o
 *   Item = { def, from:{level,stats,kw}, to?:{level,stats,kw}, at:{x,y,scale} }  at = 보드 자리(스테이지 좌표)
 *   doomed 는 먼저 보여 주고 부서지는 카드. onApply 는 어두운 막 뒤에서 보드를 새 상태로 바꿀 때 부른다
 */
export async function showSpellFocus(layer, { title, note = '', doomed = null, items, onApply }) {
  const m = modal(layer, { dim: 0.82 });
  const head = spellHeader(title);
  head.position.set(540, items.length > 4 ? 170 : 320); // 두 줄 머리말이 카드 위 레벨 글자에 닿지 않는 높이
  const cards = new Container(), top = new Container();
  m.addChild(head, cards, top);
  void head.pop();
  const fx = new Fx(top, m);
  m.once('destroyed', () => fx.destroy());
  const home = (at) => ({ x: (at.x - V.overlay.x) / V.overlay.scale, y: overlayY(at.y), s: at.scale / V.overlay.scale });
  const rise = (it, p) => {
    const v = new CardView({ def: it.def, uid: -1, ...it.from }), h = home(it.at);
    cards.addChild(v);
    return { v, h, p, go: () => tween(300, (_t, e) => { v.position.set(h.x + (p.x - h.x) * e, h.y + (p.y - h.y) * e); v.scale.set(h.s + (p.scale - h.s) * e); }, ease.outBack) };
  };

  if (doomed) { // 바치는 카드: 커졌다가 부서진다
    const d = rise(doomed, places(1)[0]);
    sfx.whoosh();
    await d.go();
    await d.v.hit(1);
    fx.burst(540, CENTER, { n: 46, tex: 'shard', colors: [0x9a2a4a, C.ivory, 0x3a0a1a], speed: 900, g: 1100, life: 1, scale: 1.6 });
    fx.shake(20);
    sfx.death();
    d.v.visible = false;
    await wait(220);
  }

  const at = places(items.length);
  const shown = items.map((it, i) => ({ it, ...rise(it, at[i]) }));
  if (shown.length) sfx.whoosh();
  await Promise.all(shown.map((s) => s.go()));
  onApply?.();

  // 주문이 닿는 순간
  sfx.cast();
  for (const { p, v } of shown) {
    v.setGlow(0x9fd4ff, 1.2);
    fx.ring(p.x, p.y, { color: 0x9fd4ff, r0: 60, r1: 230 * p.scale, width: 16 });
    fx.burst(p.x, p.y, { n: Math.round(26 / Math.sqrt(shown.length)), tex: 'spark', colors: [0x9fd4ff, C.goldLight, 0xffffff], speed: 620, g: 0, life: 0.8, scale: 0.9, jitter: 120 });
  }
  await wait(160);
  await Promise.all(shown.map((s, i) => wait(i * 80).then(() => raise(s, top, note))));
  await wait(shown.length > 1 ? 1150 : 950);

  await tween(160, (_t, e) => { top.alpha = head.alpha = 1 - e; });
  await Promise.all(shown.map(({ v, h, p }) => {
    v.setGlow(null);
    return tween(240, (_t, e) => { v.position.set(p.x + (h.x - p.x) * e, p.y + (h.y - p.y) * e); v.scale.set(p.scale + (h.s - p.scale) * e); }, ease.inCubic);
  }));
  await m.close();
}

/** 카드 한 장의 값 올리기: 숫자가 굴러가고 보석 아래에 +N, 그 아래에 얻은 키워드 */
async function raise({ it, v, p }, top, note) {
  const to = it.to ?? it.from, { stats, kws } = diffStats(it.from.stats, to.stats), k = p.scale;
  const lv = to.level - it.from.level, big = k > 1.5;
  const pop = (c, x, y, s = 1) => { c.position.set(x, y); top.addChild(c); return tween(260, (_t, e) => { c.scale.set(s * (0.3 + 0.7 * e)); c.alpha = Math.min(1, e * 2); }, ease.outBack); };
  if (lv) sfx.match(to.level); else sfx.buff();
  v.update({ ...to, stats: to.stats ? { ...to.stats, ...Object.fromEntries(stats.map((d) => [d.key, d.from])) } : undefined });
  if (lv) void pop(makeText(`레벨 ${format(it.from.level)} → ${format(to.level)}`, { size: big ? 56 : 34, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 10 }), p.x, p.y - (CH / 2) * k - (big ? 56 : 30) - (to.level >= 3 ? 24 * k : 0)); // ★ 알약 위로
  void v.pulse(0.1, 360);
  const base = p.y + (CH / 2) * k;
  for (const d of stats) {
    const up = d.to > d.from, inner = d.key === 'speed' || d.key === 'loyalty';
    const t = makeText(`${up ? '+' : '-'}${format(Math.abs(d.to - d.from))}`, { size: big ? 60 : 36, fill: up ? UP : DOWN, stroke: 0x12081a, strokeWidth: big ? 12 : 8 });
    void pop(t, p.x + MEDALS[d.key].x * k * 1.05, base + (big ? 52 : 34) + (inner ? (big ? 44 : 26) : 0)); // 가운데 두 개는 한 단 아래 (긴 숫자끼리 겹치지 않게)
    void v.popStat(d.key);
  }
  // 얻은 키워드, 건물 오라, 사본 같은 결과
  const chips = kws.map(({ k: name, add }) => pill(`${KEYWORDS[name].ko}${KEYWORDS[name].val ? ` +${format(add)}` : ''}`, `kw_${name}`));
  if (lv && it.def.type === 'building' && auraText(it.def, to.level)) chips.push(pill(auraText(it.def, to.level)));
  if (note) chips.push(pill(note));
  if (chips.length) {
    const line = new Container(), w = chips.reduce((s, c) => s + c.w + 16, -16);
    let x = -w / 2;
    for (const c of chips) { c.x = x + c.w / 2; x += c.w + 16; line.addChild(c); }
    const y = base + (stats.length ? (big ? 180 : 100) : big ? 76 : 50);
    void pop(line, p.x, y, Math.min(1, (k > 2 ? 1000 : 200 * k) / w));
  }
  if (!stats.length) { await wait(400); return; }
  await tween(620, (_t, e) => { for (const d of stats) v.setStat(d.key, Math.round(d.from + (d.to - d.from) * e)); }, ease.outCubic);
  for (const d of stats) v.setStat(d.key, d.to);
}
