// 로코코 카드: 상아 양피지 + 카메오 타원 일러스트 + 리본 이름표 + 4스탯 메달
//   좌상 충성도(리본) · 우상 속도(시곗바늘) · 좌하 공격력(검) · 우하 체력(하트)
import { Container, Graphics, Sprite, CanvasTextMetrics } from 'pixi.js';
import { getTexture, getOval } from '../assets/AssetLoader.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { kwLabel, TYPE_KO, KEYWORDS } from '../data/keywords.js';
import { format } from '../core/bignum.js';
import { actionCount } from '../logic/combat.js';
import { starsOf, buildingText, isTurret } from '../logic/stats.js';
import { C, CARD_TYPE } from './theme.js';
import { makeText, fitText, drawIcon, shadeNum } from './ui.js';
import { tween, tweenTo, ease } from './tween.js';

export const CW = 200;
export const CH = 272;

export const MEDALS = {
  loyalty: { x: -CW / 2 + 22, y: -CH / 2 + 24, r: 21, color: C.loy, icon: 'ribbon' },
  speed: { x: CW / 2 - 22, y: -CH / 2 + 24, r: 21, color: C.spd, icon: 'clock' },
  atk: { x: -CW / 2 + 24, y: CH / 2 - 26, r: 27, color: C.atk, icon: 'sword' },
  hp: { x: CW / 2 - 24, y: CH / 2 - 26, r: 27, color: C.hp, icon: 'heart' },
};

// 작게 그려질 때(스테이지 기준 배율 < DETAIL_ON)는 룰 문장 대신 키워드 칩, 크게 그려질 때는 룰 문장.
// 확대/축소 트윈 중 깜빡이지 않도록 경계에 여유(히스테리시스)를 둔다
const DETAIL_ON = 1.2, DETAIL_OFF = 1.15;

// 키워드 칩: 한 글자 + 계열 색 (공격 와인, 방어 청, 회복 녹, 기동 금)
const KW_CHIP = {
  guard: ['수', 0x2f5a82], shield: ['보', 0x2f5a82], faith: ['신', 0x2f5a82],
  seduce: ['유', C.wine], curse: ['저', C.wine], duel: ['결', C.wine], valor: ['기', C.wine],
  mercenary: ['용', C.wine], sacrifice: ['희', C.wine], steal: ['섭', C.wine],
  heal: ['치', 0x2f7a52], healAura: ['탑', 0x2f7a52],
  ranged: ['원', C.goldDark], haste: ['속', C.goldDark], free: ['자', C.goldDark], turret: ['포', C.goldDark],
};
const CHIP_R = 16, CHIP_GAP = 36, MAX_CHIPS = 3;

/** 텍스트를 maxLines 줄 안으로 자르고 넘치면 말줄임(…) */
function clampLines(t, str, maxLines) {
  const lines = (s) => CanvasTextMetrics.measureText(s, t.style).lines.length;
  t.text = str;
  if (!str || lines(str) <= maxLines) return;
  let lo = 0, hi = str.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lines(str.slice(0, mid).trimEnd() + '…') <= maxLines) lo = mid; else hi = mid - 1;
  }
  t.text = str.slice(0, lo).replace(/[,\s]+$/, '') + '…';
}

/** 카드 설명 한 줄 (주문/건물 효과, 유닛 키워드) */
function cardRules(def, level = 1, kw = null) {
  if (def.type === 'building') return buildingText(def, level);
  if (def.type === 'spell') return def.text;
  return kwLabel(kw ?? def.kw);
}

export class CardView extends Container {
  /**
   * @param {{def:any, level?:number, stats?:any, kw?:any, uid?:number}} model
   * @param {{faceUp?:boolean}} [o]
   */
  constructor(model, { faceUp = true, detail = 'auto' } = {}) {
    super();
    /** 'auto' | 'compact' | 'full' : auto 는 화면 배율로 결정 */
    this.detail = detail;
    this.model = model;
    this.uid = model.uid;
    this.def = model.def;
    this.faceUp = faceUp;
    const def = model.def;
    const pr = PRINCESS_BY_ID[def.princess];

    this.body = new Container();
    this.addChild(this.body);

    // 바닥 그림자 + 진영/행동 글로우
    this.shadow = new Graphics().roundRect(-CW / 2 + 6, -CH / 2 + 12, CW, CH, 18).fill({ color: 0x000000, alpha: 0.35 });
    this.glow = new Graphics();
    this.body.addChild(this.shadow, this.glow);

    // 앞면
    const f = (this.front = new Container());
    const frame = new Sprite(getTexture('frame:card'));
    frame.anchor.set(0.5); frame.width = CW; frame.height = CH;
    f.addChild(frame);

    const ovalY = -36, rx = 64, ry = 74;
    const art = new Sprite(getOval(`card:${def.id}`));
    art.anchor.set(0.5); art.width = rx * 2; art.height = ry * 2; art.y = ovalY;
    const ring = new Graphics()
      .ellipse(0, ovalY, rx + 5, ry + 5).stroke({ color: C.goldDark, width: 6 })
      .ellipse(0, ovalY, rx + 4, ry + 4).stroke({ color: C.gold, width: 3 })
      .ellipse(0, ovalY, rx, ry).stroke({ color: C.goldLight, width: 1.5 });
    // 타원 위아래 장식 구슬
    ring.circle(0, ovalY - ry - 6, 5).fill({ color: C.gold }).circle(0, ovalY + ry + 6, 4).fill({ color: C.gold });
    f.addChild(art, ring);

    // 리본 이름표
    const rib = new Graphics();
    const rw = 92, rh = 17, ry0 = 52, col = pr.color, dk = shadeNum(col, -0.3);
    for (const d of [-1, 1]) rib.poly([d * (rw - 6), ry0 - rh + 6, d * (rw + 14), ry0 - rh + 6, d * (rw + 6), ry0 + 3, d * (rw + 14), ry0 + rh + 6, d * (rw - 6), ry0 + rh + 6]).fill({ color: dk }).stroke({ color: C.goldDark, width: 1.5 });
    rib.roundRect(-rw, ry0 - rh, rw * 2, rh * 2, 6).fill({ color: col }).stroke({ color: C.goldDark, width: 2 });
    const name = (this.nameText = makeText(def.nameKo, { size: CARD_TYPE.name, bold: true, fill: pr.deep }));
    name.y = ry0; this.nameW = rw * 2 - 14;
    f.addChild(rib, name);

    // 효과/키워드 문구
    const isUnit = def.type === 'unit';
    const hasStats = isUnit || isTurret(def); // 포탑은 유닛처럼 스탯 메달을 가진다 (충성도 제외)
    this.hasStats = hasStats;
    this.rules = makeText('', { size: CARD_TYPE.rules, fill: C.ink, wrap: 84, lineHeight: 19 });
    this.rules.anchor.set(0.5, 0);
    this.rules.y = 75;
    // 작은 카드용 키워드 칩 줄 (리본 아래, 공격/체력 메달 사이)
    this.chips = new Container();
    this.chips.y = 92;
    f.addChild(this.rules, this.chips);
    if (!isUnit) {
      // 타입 칩: 상단 코너 장식에 가리지 않도록 타원 아래(리본 바로 위)에 작은 필 칩으로
      const tag = makeText(TYPE_KO[def.type], { size: CARD_TYPE.tag, bold: true, fill: C.goldLight, spacing: 1 });
      const w = Math.max(44, tag.width + 18);
      const chip = new Container();
      chip.addChild(new Graphics().roundRect(-w / 2, -11, w, 22, 11).fill({ color: C.wine }).stroke({ color: C.gold, width: 1.5 }), tag);
      chip.y = ry0 - rh - 8;
      f.addChild(chip);
    }

    // 별 + 레벨
    this.stars = new Container();
    this.stars.y = ovalY - ry - 4;
    this.levelTag = new Container();
    this.levelTag.y = CH / 2 - 14;
    f.addChild(this.stars, this.levelTag);

    // 스탯 메달
    this.medals = {};
    this.statText = {};
    if (hasStats) {
      for (const [key, m] of Object.entries(MEDALS)) {
        if (key === 'loyalty' && !isUnit) continue;
        const b = new Container();
        b.position.set(m.x, m.y);
        const g = new Graphics()
          .circle(0, 2, m.r + 2).fill({ color: 0x000000, alpha: 0.3 })
          .circle(0, 0, m.r + 3).fill({ color: C.goldDark })
          .circle(0, 0, m.r).fill({ color: m.color })
          .circle(0, 0, m.r - 3).stroke({ color: C.goldLight, width: 1.5, alpha: 0.8 });
        const ic = drawIcon(new Graphics(), m.icon, m.r * 1.3, 0xffffff);
        ic.alpha = 0.28;
        const t = makeText('0', { size: m.r > 24 ? CARD_TYPE.statBig : CARD_TYPE.statSmall, bold: true, fill: 0xffffff, stroke: 0x2a1408, strokeWidth: 4, title: false });
        b.addChild(g, ic, t);
        f.addChild(b);
        this.medals[key] = b;
        this.statText[key] = t;
      }
    }

    // 공격 횟수 배지 ×N (N ≥ 2): 속도 시계 메달 바로 아래 작은 리본
    this.actBadge = new Container();
    this.actBadge.position.set(CW / 2 - 24, -CH / 2 + 24 + 21 + 17);
    this.actBadge.visible = false;
    this.actText = makeText('×2', { size: 17, bold: true, fill: C.goldLight, stroke: 0x2a1408, strokeWidth: 3, title: false });
    this.actBadge.addChild(
      new Graphics().roundRect(-20, -11, 40, 22, 11).fill({ color: C.wine }).stroke({ color: C.gold, width: 2 }),
      this.actText);
    if (hasStats) f.addChild(this.actBadge);

    // 피격 섬광
    this.flashG = new Graphics().roundRect(-CW / 2, -CH / 2, CW, CH, 18).fill({ color: 0xffffff });
    this.flashG.alpha = 0;
    f.addChild(this.flashG);

    // 뒷면
    this.back = new Sprite(getTexture('frame:back'));
    this.back.anchor.set(0.5); this.back.width = CW; this.back.height = CH;

    this.body.addChild(this.front, this.back);
    this.update(model);
    this.applyFace();
    this.setDetail(detail === 'full' ? 'full' : 'compact');
    // auto: 그릴 때마다 스테이지 기준 배율을 보고 정보 위계를 바꾼다 (바뀔 때만 다시 배치)
    if (detail === 'auto') this.onRender = () => this.autoDetail();
  }

  /** 스테이지 루트(화면 맞춤 스케일) 아래에서 누적된 배율 */
  stageScale() {
    let s = 1, n = this;
    while (n && n.parent && n.parent.parent) { s *= Math.abs(n.scale.x); n = n.parent; }
    return s;
  }

  autoDetail() {
    const s = this.stageScale();
    if (this._mode === 'compact' && s >= DETAIL_ON) this.setDetail('full');
    else if (this._mode === 'full' && s < DETAIL_OFF) this.setDetail('compact');
  }

  /** 'compact': 이름 + 스탯 + 키워드 칩. 'full': 이름 + 룰 문장(스탯 카드는 2줄, 말줄임) */
  setDetail(mode) {
    this._mode = mode;
    const full = mode === 'full';
    this.nameText.style.fontSize = full ? CARD_TYPE.nameFull : CARD_TYPE.name;
    fitText(this.nameText, this.nameW);
    this.layoutRules();
  }

  /** 룰 문장/키워드 칩 배치 (모드, 레벨, 키워드가 바뀔 때) */
  layoutRules() {
    const full = this._mode === 'full', r = this.rules, st = r.style;
    const kws = Object.entries(this._kw ?? {}).filter(([k]) => KW_CHIP[k]);
    // 스탯 카드는 작을 때 칩만 (칩이 없으면 문장 1줄로 대신)
    const chipsOnly = !full && this.hasStats && kws.length > 0;
    this.chips.visible = chipsOnly;
    r.visible = !chipsOnly && !!this._rulesStr;
    if (chipsOnly) { this.buildChips(kws); return; }
    const lvShown = this.levelTag.children.length > 0;
    if (this.hasStats) {
      // 공격/체력 메달 안쪽 끝(±49)에 닿지 않도록 wrap 84, 최대 2줄
      Object.assign(st, { fontSize: CARD_TYPE.rules, wordWrapWidth: 84, lineHeight: 19 });
      clampLines(r, this._rulesStr, full ? 2 : 1);
    } else {
      // 스탯 없는 카드(주문, 오라 건물): 하단 코너 소용돌이 안쪽 폭 122
      const big = !full;
      // 큰 카드는 3줄까지라 한 단계 작게(줄 간격 17) 써서 하단 테두리(y 128) 위에서 끝나게 한다
      Object.assign(st, { fontSize: big ? CARD_TYPE.rulesCompact : CARD_TYPE.rules - 1, wordWrapWidth: 122, lineHeight: big ? 22 : 17 });
      clampLines(r, this._rulesStr, big || lvShown ? 2 : 3);
    }
    r.scale.set(1);
  }

  buildChips(kws) {
    const shown = kws.length > MAX_CHIPS ? [...kws.slice(0, MAX_CHIPS - 1), ['+', kws.length - MAX_CHIPS + 1]] : kws;
    const key = shown.map(([k]) => k).join(',');
    if (this._chipKey === key) return;
    this._chipKey = key;
    this.chips.removeChildren().forEach((c) => c.destroy({ children: true }));
    shown.forEach(([k, v], i) => {
      const [ch, col] = k === '+' ? [`+${v}`, C.ink] : KW_CHIP[k];
      const c = new Container();
      c.x = (i - (shown.length - 1) / 2) * CHIP_GAP;
      const t = makeText(ch, { size: CARD_TYPE.chip, bold: true, fill: 0xffffff, title: false });
      fitText(t, CHIP_R * 1.6);
      c.addChild(new Graphics()
        .circle(0, 1.5, CHIP_R + 1).fill({ color: 0x000000, alpha: 0.25 })
        .circle(0, 0, CHIP_R).fill({ color: col }).stroke({ color: C.gold, width: 2 }), t);
      if (k !== '+') c.label = KEYWORDS[k].ko;
      this.chips.addChild(c);
    });
  }

  applyFace() { this.front.visible = this.faceUp; this.back.visible = !this.faceUp; }

  /** 모델 갱신 (레벨/스탯/키워드) */
  update(model) {
    Object.assign(this.model, model);
    const m = this.model;
    this.setLevel(m.level ?? 1);
    this._kw = m.stats?.kw ?? m.kw ?? this.def.kw;
    this._rulesStr = cardRules(this.def, m.level ?? 1, m.stats?.kw ?? m.kw);
    if (this._mode) this.layoutRules();
    const st = m.stats ?? this.def.stats;
    for (const k of Object.keys(this.statText)) this.setStat(k, st[k]);
    this.setActions(m.stats ? actionCount(m.stats) : 1);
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
    fitText(t, MEDALS[key].r * 1.8);
  }

  setLevel(level) {
    if (this._lvBuilt === level) return; // 같은 레벨이면 별/레벨 태그를 다시 만들지 않음
    this._lvBuilt = level;
    this.level = level;
    const n = starsOf(level);
    this.stars.removeChildren().forEach((c) => c.destroy());
    if (n > 0) {
      const shown = Math.min(n, 5);
      for (let i = 0; i < shown; i++) {
        const s = drawIcon(new Graphics(), 'star', 22, C.goldLight);
        s.x = (i - (shown - 1) / 2) * 20;
        this.stars.addChild(s);
      }
      if (n > 5) {
        const t = makeText(`×${n}`, { size: 18, bold: true, fill: C.goldLight, stroke: C.ink, strokeWidth: 4 });
        t.x = shown * 10 + 18;
        this.stars.addChild(t);
      }
    }
    this.levelTag.removeChildren().forEach((c) => c.destroy());
    if (level > 1 && this.def.type !== 'spell') {
      const g = new Graphics().roundRect(-30, -12, 60, 24, 12).fill({ color: C.wine }).stroke({ color: C.gold, width: 2 });
      const t = makeText(`Lv ${format(level)}`, { size: 15, bold: true, fill: C.goldLight });
      fitText(t, 54);
      this.levelTag.addChild(g, t);
    }
  }

  /** 테두리 글로우: null | 색 */
  setGlow(color, alpha = 0.85) {
    if (this._glowKey === `${color}|${alpha}`) return; // 같은 글로우면 다시 그리지 않음
    this._glowKey = `${color}|${alpha}`;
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
