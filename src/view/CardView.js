// v2 카드 (A+C): 종류별 프레임(유닛 아치 · 건물 지붕 · 주문 원) + 이름 리본 + 키워드 구획 + 스탯 보석 4개
//   보석은 아래 테두리에 한 줄: 공격 · 속도 · 충성도 · 체력 (cards_and_icons.png)
import { Container, Graphics, Sprite } from 'pixi.js';
import { getTexture, getIcon } from '../assets/AssetLoader.js';
import { KEYWORDS } from '../data/keywords.js';
import { format } from '../core/bignum.js';
import { actionCount } from '../logic/combat.js';
import { starsOf, isTurret, mult, speedMult } from '../logic/stats.js';
import { M, V2, ROUND_FONT } from './theme.js';
import { makeText, fitText, drawIcon } from './ui.js';
import { tween, tweenTo, ease } from './tween.js';
import { frameTexture, gemTexture } from './matteArt.js';

// 프레임 PNG 800×1120 을 1/4 로 표시
export const CW = 200;
export const CH = 280;
const S = CW / 800;
/** 프레임 PNG 의 투명 창 (원본 픽셀, 측정값) */
const WINDOW = { unit: [103, 75, 697, 645], building: [103, 94, 697, 645], spell: [106, 68, 694, 627] };
const toCard = ([x0, y0, x1, y1]) => ({ x: x0 * S - CW / 2, y: y0 * S - CH / 2, w: (x1 - x0) * S, h: (y1 - y0) * S });
const RIBBON_Y = 688 * S - CH / 2;   // 이름 리본 중심
const PANEL = { y: 900 * S - CH / 2, w: 150, h: 54 };  // 양피지 구획 중심과 안쪽 크기
const GEAR_Y = 55 * S - CH / 2;      // 위쪽 톱니(레벨) 중심

/** 스탯 보석. 키는 전투 이벤트와 같은 이름 (loyalty, speed, atk, hp) */
export const MEDALS = {
  atk: { x: -80, y: CH / 2 - 18, r: 24, gem: 'atk', base: 24 },
  speed: { x: -27, y: CH / 2 - 14, r: 19, gem: 'spd', base: 19 },
  loyalty: { x: 27, y: CH / 2 - 14, r: 19, gem: 'loy', base: 19 },
  hp: { x: 80, y: CH / 2 - 18, r: 24, gem: 'hp', base: 24 },
};

/**
 * 보드 전용 배치 (폰 폭 405px 에서 읽히게). 보석 4개는 그대로 한 줄이고 이름 글자만 뺀다.
 * 크기는 카드 로컬 px. size: 글자 크기 [2자 이하, 3자, 그 이상]. 화면 CSS px = 크기 × 카드 배율 × 0.375.
 */
const BOARD_MEDALS = {
  atk: { x: -82, y: 114, d: 62, size: [40, 35, 27] },
  speed: { x: -27, y: 118, d: 46, size: [31, 28, 24] },
  loyalty: { x: 27, y: 118, d: 46, size: [31, 28, 24] },
  hp: { x: 82, y: 114, d: 62, size: [40, 35, 27] },
};
/** 후열은 카드가 작고 옆 칸과 간격이 넓어 글자를 더 키운다. half: 보석 줄이 쓸 수 있는 반폭 (카드 반폭 100) */
const BOARD_ROW = { F: { k: 1, half: 112 }, B: { k: 1.15, half: 125 } };
const BOARD_PANEL_Y = 59; // 이름 리본 자리까지 올린 키워드 구획 중심
const BOARD_GEM_UP = 9;   // 숫자에 가려도 보석 모양과 색이 보이게 보석은 위로, 숫자는 살짝 아래로

/** 마침표, 쉼표를 0.4자로 센 글자 수 */
const textLen = (s) => [...s].reduce((n, ch) => n + (ch === '.' || ch === ',' ? 0.4 : 1), 0);

/**
 * v2 스탯 보석 안 숫자의 글자 크기 (작업 4에서 setStat이 사용).
 * 보석 크기는 고정이고 숫자 길이는 상한이 없다. format() 결과의 예:
 *   '7' · '96' · '120' · '1,234' · '12.3K' · '1.23M' · '999T' · '1.23e45'
 * 시안(battle_v2.png)에서는 2자리(96)보다 3자리(100, 120)가 작게 그려져 있다.
 * 이 함수가 정한 크기 뒤에 fitText()가 한 번 더 최대 폭으로 눌러 주는 안전망이 있다.
 * @param {string} s     format() 결과 문자열
 * @param {number} base  2자리 숫자 기준 글자 크기(px). 보드 카드 약 34, 손패 카드 약 26
 * @returns {number}     글자 크기(px)
 */
function gemFontSize(s, base) {
  // 마침표·쉼표는 숫자 반 칸 정도 폭이라 0.4자로 센다. 2자까지 기준 크기, 이후 1자마다 12%씩 줄이되 기준의 60% 밑으로는 내리지 않는다.
  const len = textLen(s);
  return Math.round(base * Math.max(0.6, 1 - Math.max(0, len - 2) * 0.12));
}

/** Jua 숫자 */
function num(str, size, o = {}) {
  const t = makeText(str, { size, fill: 0xffffff, stroke: V2.numOutline, strokeWidth: Math.max(3, size * 0.16), ...o });
  t.style.fontFamily = ROUND_FONT;
  return t;
}

/** 키워드 배지 (값이 있으면 오른쪽 아래 숫자) */
function kwBadge(k, v, size) {
  const c = new Container();
  const sp = new Sprite(getIcon(`kw_${k}`));
  sp.anchor.set(0.5); sp.width = sp.height = size;
  c.addChild(sp);
  if (KEYWORDS[k]?.val && v != null) {
    const t = num(format(v), size * 0.55);
    t.anchor.set(0, 0.5); t.position.set(size * 0.22, size * 0.3);
    c.addChild(t);
  }
  return c;
}

/** 보석 아이콘 + "+30%" 같은 짧은 수식 */
function gemDelta(gem, label, size) {
  const c = new Container();
  const sp = new Sprite(gemTexture(gem));
  sp.anchor.set(0.5); sp.width = sp.height = size;
  const t = num(label, size * 0.78, { fill: V2.inkBrown, stroke: null });
  t.anchor.set(0, 0.5); t.x = size * 0.55;
  c.addChild(sp, t);
  return c;
}

/** 가로로 늘어놓고 maxW 안으로 축소 */
function row(items, gap, maxW) {
  const c = new Container();
  let x = 0;
  const widths = items.map((it) => it.getLocalBounds().width);
  for (const [i, it] of items.entries()) {
    const b = it.getLocalBounds();
    it.x = x - b.x; x += widths[i] + gap;
    c.addChild(it);
  }
  const w = Math.max(0, x - gap);
  for (const it of items) it.x -= w / 2;
  if (w > maxW) c.scale.set(maxW / w);
  return c;
}

export class CardView extends Container {
  /**
   * @param {{def:any, level?:number, stats?:any, kw?:any, uid?:number}} model
   * @param {{faceUp?:boolean, board?:boolean}} [o] board: 보드에 놓인 카드 (큰 숫자, 이름 글자 없음)
   */
  constructor(model, { faceUp = true, board = false } = {}) {
    super();
    this.onBoard = board;
    this.boardRow = 'F';
    this.model = model;
    this.uid = model.uid;
    this.def = model.def;
    this.faceUp = faceUp;
    const def = model.def;

    this.body = new Container();
    this.addChild(this.body);

    // 바닥 그림자 1단 + 진영/행동 글로우
    this.shadow = new Graphics().roundRect(-CW / 2 + 4, -CH / 2 + 8, CW, CH, 16).fill({ color: 0x000000, alpha: 0.3 });
    this.glow = new Graphics();
    this.body.addChild(this.shadow, this.glow);

    // 앞면: 그림(창 크기에 맞춰 위쪽 기준 cover) → 프레임
    const f = (this.front = new Container());
    const win = toCard(WINDOW[def.type] ?? WINDOW.unit);
    const tex = getTexture(`card:${def.id}`);
    const art = new Sprite(tex);
    const sc = Math.max(win.w / tex.width, win.h / tex.height);
    art.scale.set(sc);
    art.position.set(win.x + win.w / 2 - (tex.width * sc) / 2, win.y);
    const mask = new Graphics().rect(win.x, win.y, win.w, win.h).fill(0xffffff);
    art.mask = mask;
    const frame = new Sprite(frameTexture(def.type, board && (def.type === 'unit' || isTurret(def) ? 'stats' : 'plain'))) // 매트 놋쇠 프레임 (코드로 한 번 그려 캐시);
    frame.anchor.set(0.5); frame.width = CW; frame.height = CH;
    f.addChild(art, mask, frame);

    if (!board) {
      const name = num(def.nameKo, 20, { strokeWidth: 4 });
      name.y = RIBBON_Y; fitText(name, 150);
      f.addChild(name);
    }

    // 양피지 구획: 키워드 배지 · 건물 수식 · 주문 짧은 글
    this.panel = new Container();
    this.panel.y = board ? BOARD_PANEL_Y : PANEL.y;
    f.addChild(this.panel);

    // 레벨(위 톱니)과 별
    this.levelTag = new Container();
    this.levelTag.y = GEAR_Y;
    this.stars = new Container();
    this.stars.y = GEAR_Y - 26;
    f.addChild(this.levelTag, this.stars);

    // 스탯 보석
    const isUnit = def.type === 'unit';
    const hasStats = isUnit || isTurret(def); // 포탑은 충성도 없이 스탯을 가진다
    this.medals = {};
    this.statText = {};
    if (hasStats) {
      for (const [key, m] of Object.entries(MEDALS)) {
        if (key === 'loyalty' && !isUnit) continue;
        const bm = board ? BOARD_MEDALS[key] : null;
        const b = new Container();
        b.position.set((bm ?? m).x, (bm ?? m).y);
        const g = new Sprite(gemTexture(m.gem));
        g.anchor.set(0.5); g.width = g.height = bm ? bm.d : m.r * 2.1;
        const t = num('0', bm ? bm.size[0] : m.base);
        if (bm) { g.y = -BOARD_GEM_UP; t.y = 3; }
        b.addChild(g, t);
        f.addChild(b);
        this.medals[key] = b;
        this.statText[key] = t;
      }
    }

    // 공격 횟수 ×N (N ≥ 2): 그림 창 왼쪽 위
    this.actBadge = new Container();
    this.actBadge.position.set(win.x + (board ? 28 : 22), win.y + (board ? 36 : 16));
    if (board) this.actBadge.scale.set(1.35);
    this.actBadge.visible = false;
    this.actText = num('×2', 17);
    this.actBadge.addChild(new Graphics().roundRect(-21, -12, 42, 24, 12).fill({ color: V2.discardBottom }), this.actText);
    if (hasStats) f.addChild(this.actBadge);

    // 피격 섬광
    this.flashG = new Graphics().roundRect(-CW / 2, -CH / 2, CW, CH, 16).fill({ color: 0xffffff });
    this.flashG.alpha = 0;
    f.addChild(this.flashG);

    // 뒷면
    this.back = new Sprite(getTexture('frame:back'));
    this.back.anchor.set(0.5); this.back.width = CW; this.back.height = CH;

    this.body.addChild(this.front, this.back);
    this.update(model);
    this.applyFace();
    // 전투 중 이동, 변절로 줄이 바뀌면(slotRow) 그 줄의 크기로 다시 맞춘다
    if (board) this.onRender = () => this.fitRow();
  }

  /** 보드 카드: 지금 서 있는 줄에 맞춰 글자 크기 갱신 */
  fitRow() {
    const row = (this.slotRow ?? this.slot?.row) === 'B' ? 'B' : 'F';
    if (row === this.boardRow) return;
    this.boardRow = row;
    this.setLevel(this.level);
    for (const k of Object.keys(this.statText)) this.setStat(k, this.cur[k]);
  }

  /** 보드 보석 한 줄: 숫자 폭에 맞춰 옆으로 밀고, 넘치면 가로로만 좁힌 뒤 마지막에 전체를 줄인다 */
  layoutBoardRow() {
    const { k, half } = BOARD_ROW[this.boardRow];
    const keys = Object.keys(this.statText);
    const gap = 3;
    const items = keys.map((key) => {
      const t = this.statText[key];
      t.scale.set(1);
      const gem = BOARD_MEDALS[key].d * k;
      this.medals[key].children[0].width = this.medals[key].children[0].height = gem;
      return { key, t, text: t.width, gem: gem * 0.92 }; // 0.92: 보석 텍스처의 실제 그림 폭
    });
    const need = (sx, s) => items.reduce((n, it) => n + Math.max(it.text * sx, it.gem) * s, gap * (items.length - 1));
    let sx = 1, s = 1;
    while (need(sx, s) > half * 2 && sx > 0.78) sx -= 0.02;
    while (need(sx, s) > half * 2 && s > 0.5) s -= 0.02;
    const w = items.map((it) => Math.max(it.text * sx, it.gem) * s);
    const x = items.map((it) => BOARD_MEDALS[it.key].x);
    for (let i = 0; i < x.length; i++) x[i] = Math.max(x[i], i ? x[i - 1] + (w[i - 1] + w[i]) / 2 + gap : -half + w[0] / 2);
    for (let i = x.length - 1; i >= 0; i--) x[i] = Math.min(x[i], i < x.length - 1 ? x[i + 1] - (w[i + 1] + w[i]) / 2 - gap : half - w[i] / 2);
    items.forEach((it, i) => {
      this.medals[it.key].x = x[i];
      it.t.scale.set(sx * s, s);
    });
  }

  applyFace() { this.front.visible = this.faceUp; this.back.visible = !this.faceUp; }

  /** 모델 갱신 (레벨/스탯/키워드) */
  update(model) {
    Object.assign(this.model, model);
    const m = this.model;
    this.setLevel(m.level ?? 1);
    this.drawPanel(m.level ?? 1, m.stats?.kw ?? m.kw);
    const st = m.stats ?? this.def.stats;
    for (const k of Object.keys(this.statText)) this.setStat(k, st[k]);
    this.setActions(m.stats ? actionCount(m.stats) : 1);
  }

  /** 양피지 구획. 유닛: 키워드 배지 · 건물: 오라 수식 + 키워드 · 주문: 짧은 글 (아이콘 수식은 데이터가 생기면) */
  drawPanel(level, kwOverride) {
    this.panel.removeChildren().forEach((c) => c.destroy({ children: true }));
    const def = this.def;
    let content;
    if (def.type === 'spell') {
      content = makeText(def.text, { size: 15, fill: V2.inkBrown, wrap: PANEL.w, lineHeight: 18 });
      content.style.fontFamily = ROUND_FONT;
      if (content.height > PANEL.h) content.scale.set(PANEL.h / content.height);
    } else {
      const items = [];
      if (def.type === 'building') {
        const a = def.aura ?? {}, m = mult(level);
        if (a.atk) items.push(gemDelta('atk', `+${format(Math.round(a.atk * m))}%`, 22));
        if (a.hp) items.push(gemDelta('hp', `+${format(Math.round(a.hp * m))}%`, 22));
        if (a.loyalty) items.push(gemDelta('loy', `+${format(Math.round(a.loyalty * m))}%`, 22));
        if (a.speed) items.push(gemDelta('spd', `+${format(a.speed * speedMult(level))}`, 22));
        for (const [k, v] of Object.entries(a.grant ?? {})) if (KEYWORDS[k]) items.push(kwBadge(k, v * m, 34));
      }
      const kw = kwOverride ?? def.kw ?? {};
      const m = def.type === 'building' ? mult(level) : 1; // 유닛은 stats.kw 에 이미 배율이 들어온다
      for (const [k, v] of Object.entries(kw)) {
        if (!KEYWORDS[k]) continue;
        if (k === 'ranged' && isTurret(def)) continue; // 포탑은 원거리를 포함한다
        items.push(kwBadge(k, v * (kwOverride ? 1 : m), 44));
      }
      content = row(items, 8, PANEL.w);
    }
    this.panel.addChild(content);
  }

  /** 공격 횟수 배지: 2회 이상일 때만 표시 (전투와 같은 actionCount, 상한 7 표시 전 원값) */
  setActions(n) {
    this.actions = n;
    this.actBadge.visible = n >= 2;
    if (n >= 2) this.actText.text = `×${format(n)}`;
  }

  setStat(key, value) {
    (this.cur ??= {})[key] = value;
    const t = this.statText[key];
    if (!t) return;
    t.text = format(Math.max(0, value));
    if (this.onBoard) {
      const len = textLen(t.text);
      t.style.fontSize = Math.round(BOARD_MEDALS[key].size[len <= 2 ? 0 : len <= 3 ? 1 : 2] * BOARD_ROW[this.boardRow].k);
      this.layoutBoardRow();
      return;
    }
    t.style.fontSize = gemFontSize(t.text, MEDALS[key].base);
    fitText(t, MEDALS[key].r * 1.55); // 보석 안쪽 면 폭
  }

  setLevel(level) {
    this.level = level;
    const n = starsOf(level);
    this.stars.removeChildren().forEach((c) => c.destroy());
    this.levelTag.removeChildren().forEach((c) => c.destroy());
    if (this.onBoard) return this.boardLevel(level, n);
    if (n > 0) {
      // 별 알약: "3 + 별" (문자 기호 대신 아이콘)
      const t = num(format(n), 18, { fill: V2.star });
      const s = drawIcon(new Graphics(), 'star', 18, V2.star);
      const w = t.width + 26;
      t.x = -w / 2 + 6 + t.width / 2; s.x = w / 2 - 13;
      this.stars.addChild(new Graphics().roundRect(-w / 2, -13, w, 26, 13).fill({ color: V2.levelBand }), t, s);
    }
    const t = num(format(level), 13, { strokeWidth: 0, stroke: null });
    fitText(t, 20);
    this.levelTag.addChild(t);
  }

  /** 보드 레벨표: 놋쇠 원 안의 큰 레벨 숫자, 별이 있으면 오른쪽에 붙는 알약 */
  boardLevel(level, stars) {
    const lv = num(format(level), 30, { fill: V2.inkBrown, stroke: null });
    fitText(lv, 34);
    const disc = new Graphics().circle(0, 0, 22).fill({ color: M.brassEdge }).circle(0, 0, 19).fill({ color: M.brass });
    const tag = new Container();
    if (stars > 0) {
      const t = num(format(stars), 26, { fill: V2.star, stroke: null });
      fitText(t, 34);
      const s = drawIcon(new Graphics(), 'star', 24, V2.star);
      const w = t.width + 34; // 숫자 + 별 + 여백
      t.x = 22 + t.width / 2; s.x = 22 + t.width + 14;
      tag.addChild(new Graphics().roundRect(0, -17, 22 + w, 34, 17).fill({ color: V2.levelBand }), t, s);
      tag.addChild(disc, lv);
      tag.pivot.x = w / 2;
    } else tag.addChild(disc, lv);
    tag.scale.set(BOARD_ROW[this.boardRow].k);
    this.levelTag.y = GEAR_Y + 3;
    this.levelTag.addChild(tag);
  }

  /** 테두리 글로우: null | 색 */
  setGlow(color, alpha = 0.85) {
    this.glow.clear();
    if (color == null) return;
    for (let k = 3; k >= 1; k--) {
      this.glow.roundRect(-CW / 2 - k * 4, -CH / 2 - k * 4, CW + k * 8, CH + k * 8, 18 + k * 4).fill({ color, alpha: alpha / (k + 1) });
    }
  }

  // ---- 연출 ----------------------------------------------------------------

  async flip(faceUp = !this.faceUp, ms = 300) {
    await tweenTo(this.body, { 'scale.x': 0 }, ms / 2, ease.inQuad);
    this.faceUp = faceUp;
    this.applyFace();
    await tweenTo(this.body, { 'scale.x': 1 }, ms / 2, ease.outBack);
  }

  /** 하얀 섬광 + 흔들림 */
  async hit(power = 1) {
    this.flashG.alpha = 0.9;
    await tween(260 + power * 80, (t) => {
      const d = 1 - t;
      this.body.x = Math.sin(t * Math.PI * 9) * (8 + power * 12) * d;
      this.body.rotation = Math.sin(t * Math.PI * 7) * 0.05 * power * d;
      this.flashG.alpha = 0.9 * Math.max(0, 1 - t * 2.5);
    }, ease.linear);
    this.body.x = 0; this.body.rotation = 0; this.flashG.alpha = 0;
  }

  /** 스탯 메달 팝 */
  async popStat(key) {
    const b = this.medals[key];
    if (!b) return;
    await tween(300, (t) => b.scale.set(1 + 0.5 * Math.sin(t * Math.PI)), ease.linear);
    b.scale.set(1);
  }

  /** 펄스 (레벨업 등) */
  async pulse(amount = 0.15, ms = 320) {
    await tween(ms, (t) => this.body.scale.set(1 + amount * Math.sin(t * Math.PI)), ease.linear);
    this.body.scale.set(1);
  }
}
