// 모달 오버레이: 확대 보기, 결과 리본, 운명의 카드(3택1), 칙령 선택, 보석상, 일차 시계
import { ColorMatrixFilter, Container, Graphics, Sprite } from 'pixi.js';
import { sfx } from '../core/sfx.js';
import { format } from '../core/bignum.js';
import { KEYWORDS, TYPE_KO } from '../data/keywords.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { auraText, isTurret, mult } from '../logic/stats.js';
import { actionCount, RULES } from '../logic/combat.js';
import { C } from './theme.js';
import { makeText, makePanel, makeButton, makeRibbon, makeRerollButton, icon, drawIcon, darkPlate, flatSlab, fitText, toast } from './ui.js';
import { CardView } from './CardView.js';
import { longPress } from './press.js';
import { ClockDial } from './ClockDial.js';
import { gemTexture } from './matteArt.js';
import { getEmblem, getIcon } from '../assets/AssetLoader.js';
import { tween, tweenTo, wait, ease } from './tween.js';
import { COVER, LAYOUT, overlayY } from './layout.js';

/** 반투명 배경 + 페이드 인. close() 로 페이드 아웃 후 제거 */
export function modal(layer, { dim = 0.78, color = 0x0a0410, tapClose = false, peek = false } = {}) {
  const m = new Container();
  const bg = new Graphics().rect(...COVER).fill({ color, alpha: dim });
  bg.eventMode = 'static';
  m.addChild(bg);
  m.alpha = 0;
  layer.addChild(m);
  tween(200, (_t, e) => { m.alpha = e; });
  m.close = async () => {
    m.closing = true;
    await tween(180, (_t, e) => { m.alpha = 1 - e; });
    m.destroy({ children: true });
  };
  if (tapClose) bg.on('pointertap', () => m.close());
  m.bg = bg;
  if (peek) addPeek(m);
  return m;
}

const PEEK_MS = 350;
/**
 * 엿보기: 빈 곳(카드/버튼이 아닌 곳)을 ~350ms 길게 누르면 오버레이가 투명해지고 입력도 통과하지 않는다.
 * 손을 떼면 복원. 짧은 탭은 아무 일도 없음. 터치/마우스 공통(pointer 이벤트).
 */
function addPeek(m) {
  const hint = makeText('빈 곳을 길게 누르면 보드 보기', { size: 26, fill: C.cream });
  hint.position.set(540, 1862);
  hint.alpha = 0.7;
  m.addChild(hint);
  let timer = null, start = null, peeking = false, token = 0, saved = [];
  const fadeTo = (a) => { const my = ++token, from = m.alpha; return tween(160, (_t, e) => { if (my === token && !m.destroyed) m.alpha = from + (a - from) * e; }, ease.linear); };
  const begin = () => {
    timer = null;
    if (m.closing || m.destroyed) return;
    peeking = true;
    saved = m.children.filter((c) => c !== m.bg).map((c) => [c, c.eventMode]);
    for (const [c] of saved) c.eventMode = 'none'; // 입력 투명
    fadeTo(0);
  };
  const end = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    start = null;
    if (!peeking) return;
    peeking = false;
    for (const [c, mode] of saved) if (!c.destroyed) c.eventMode = mode;
    saved = [];
    if (!m.closing) fadeTo(1);
  };
  m.bg.on('pointerdown', (e) => { if (!m.closing) { start = { x: e.global.x, y: e.global.y }; timer = setTimeout(begin, PEEK_MS); } });
  m.bg.on('globalpointermove', (e) => { if (timer && start && Math.hypot(e.global.x - start.x, e.global.y - start.y) > 14) { clearTimeout(timer); timer = null; } });
  for (const ev of ['pointerup', 'pointerupoutside', 'pointercancel']) m.bg.on(ev, end);
}

const INFO_W = 920;

/** 둥근 이름표 한 줄 (공주, 종류, 레벨). 가운데 정렬 */
function chipRow(chips) {
  const c = new Container(), gap = 14;
  const made = chips.map(([text, color]) => {
    const t = makeText(text, { size: 27, fill: 0xffffff }), w = t.width + 48, k = new Container();
    k.addChild(flatSlab(w, 52, { color, r: 26, shadow: 0 }), t);
    return { k, w };
  });
  let x = -(made.reduce((n, { w }) => n + w + gap, -gap)) / 2;
  for (const { k, w } of made) { k.x = x + w / 2; x += w + gap; c.addChild(k); }
  return c;
}

/** 수치판: 짙은 남색 바탕에 보석, 이름, 큰 숫자. 위쪽 끝이 y 0 */
function statPlate(cells, note) {
  const c = new Container(), h = note ? 176 : 138, cw = (INFO_W - 40) / cells.length;
  const bg = darkPlate(INFO_W, h, 30, 0.95);
  bg.y = h / 2;
  c.addChild(bg);
  cells.forEach(({ gem, name, value }, i) => {
    const x = -INFO_W / 2 + 20 + cw * (i + 0.5);
    const n = makeText(name, { size: 25, fill: C.cream });
    const v = makeText(value, { size: 48, fill: gem ? 0xffffff : C.goldLight });
    fitText(v, cw - (gem ? 62 : 16));
    n.position.set(x, 32); v.position.set(x + (gem ? 22 : 0), 86);
    c.addChild(n, v);
    if (gem) { const g = new Sprite(gemTexture(gem)); g.anchor.set(0.5); g.width = g.height = 40; g.position.set(v.x - v.width / 2 - 28, 86); c.addChild(g); }
    if (i) c.addChild(new Graphics().rect(x - cw / 2 - 1, 24, 2, 90).fill({ color: 0xffffff, alpha: 0.12 }));
  });
  if (note) { const t = makeText(note, { size: 23, fill: C.cream }); fitText(t, INFO_W - 60); t.position.set(0, 146); c.addChild(t); }
  return { c, h };
}

/** 효과판: 밝은 바탕에 아이콘 + 이름 + 풀이. 위쪽 끝이 y 0 */
function effectPlate(rows) {
  const box = new Container();
  let y = 30;
  rows.forEach(({ iconName, name, desc }, i) => {
    if (i) { box.addChild(new Graphics().rect(-INFO_W / 2 + 36, y - 13, INFO_W - 72, 2).fill({ color: C.ink, alpha: 0.12 })); y += 12; }
    let ic;
    if (iconName) { ic = new Sprite(getIcon(iconName)); ic.anchor.set(0.5); ic.width = ic.height = 76; }
    else ic = new Container({ children: [new Graphics().circle(0, 0, 36).fill({ color: 0x3f63c9 }), drawIcon(new Graphics(), 'star', 42, C.goldLight)] });
    const n = makeText(name, { size: 36, fill: C.wine, anchor: [0, 0] });
    const d = makeText(desc, { size: 29, fill: 0x5b6880, anchor: [0, 0], align: 'left', wrap: INFO_W - 200, lineHeight: 39 });
    const x = -INFO_W / 2 + 136, h = 48 + d.height;
    n.position.set(x, y); d.position.set(x, y + 48); ic.position.set(-INFO_W / 2 + 76, y + h / 2);
    box.addChild(ic, n, d);
    y += h + 26;
  });
  const h = y + 4, c = new Container(), bg = makePanel(INFO_W, h);
  bg.y = h / 2;
  c.addChild(bg, box);
  return { c, h };
}

/** 대사: 판 없이 장식선 사이의 따옴표 글. 위쪽 끝이 y 0 */
function flavorLine(text, color) {
  const c = new Container();
  const t = makeText(`“${text}”`, { size: 34, fill: color, wrap: 820, lineHeight: 46 });
  const h = t.height + 64;
  t.y = h / 2;
  const g = new Graphics();
  for (const y of [8, h - 8]) {
    g.rect(-250, y - 1, 220, 2).rect(30, y - 1, 220, 2).fill({ color, alpha: 0.45 });
    g.poly([-9, y, 0, y - 9, 9, y, 0, y + 9]).fill({ color, alpha: 0.8 });
  }
  c.addChild(g, t);
  return { c, h };
}

/** 카드 상세 보기 (길게 누르기). 수치는 남색 판, 효과는 밝은 판, 대사는 판 없이 따옴표로 나눈다 */
export function showInspect(layer, model) {
  const m = modal(layer, { tapClose: true, dim: 0.88 });
  m.eventMode = 'static';
  m.on('pointertap', () => { sfx.close(); m.close(); });
  const def = model.def, level = model.level ?? 1, pr = PRINCESS_BY_ID[def.princess];
  const v = new CardView({ ...model });
  v.position.set(540, 500);
  m.addChild(v);
  tween(260, (_t, e) => v.scale.set(1 + 0.9 * e), ease.outBack);

  const st = model.stats ?? def.stats, kw = model.stats?.kw ?? { ...def.kw, ...(model.kw ?? {}) };
  const parts = [];
  // 1) 수치
  if (def.type === 'unit' || isTurret(def)) {
    const n = actionCount({ speed: st.speed, kw });
    const over = n > RULES.maxActions ? `, 최대 ${RULES.maxActions}회, 초과분은 피해 ×${+(n / RULES.maxActions).toFixed(2)}` : '';
    const cells = [{ gem: 'atk', name: '공격', value: format(st.atk) }, { gem: 'spd', name: '속도', value: format(st.speed) }];
    if (def.type === 'unit') cells.push({ gem: 'loy', name: '충성도', value: format(st.loyalty) });
    cells.push({ gem: 'hp', name: '체력', value: format(st.hp) }, { name: '공격 횟수', value: `×${format(n)}` });
    parts.push(statPlate(cells, `공격 횟수: 속도 ${RULES.speedPerAction}마다 +1${kw.haste ? ', 신속 +1' : ''}${over}`));
  }
  // 2) 효과
  const rows = [], kwRow = (k, val, give = '') => ({ iconName: `kw_${k}`, name: `${give}${KEYWORDS[k].ko}${KEYWORDS[k].val ? ` ${format(val)}` : ''}`, desc: KEYWORDS[k].desc.replace('X', format(val)) });
  if (def.type === 'spell') {
    rows.push({ name: '주문 효과', desc: def.text });
    for (const [k, x] of Object.entries(def.spell.kw ?? {})) if (KEYWORDS[k]) rows.push(kwRow(k, x));
  } else {
    const aura = auraText(def, level), x = def.type === 'building' && !model.stats ? mult(level) : 1; // 전투 스탯이 있으면 배율이 이미 들어 있다
    if (aura) rows.push({ name: '오라', desc: aura });
    for (const [k, a] of Object.entries(def.aura?.grant ?? {})) if (KEYWORDS[k]) rows.push(kwRow(k, a * mult(level), '부여: '));
    for (const [k, a] of Object.entries(kw)) if (KEYWORDS[k]) rows.push(kwRow(k, a * x));
  }
  if (rows.length) parts.push(effectPlate(rows));
  // 3) 대사
  if (def.type !== 'spell') parts.push(flavorLine(def.text, pr.color));

  const info = new Container();
  const chips = [[pr.title, pr.deep], [TYPE_KO[def.type], 0x46587f]];
  if (level > 1) chips.push([`레벨 ${format(level)}`, 0x8a6414]);
  const head = chipRow(chips);
  head.y = 26;
  info.addChild(head);
  let y = 76;
  for (const { c, h } of parts) { c.y = y; info.addChild(c); y += h + 24; }
  const k = Math.min(1, (1800 - 806) / y); // 키워드가 아주 많으면 줄인다
  info.scale.set(k);
  info.position.set(540, 806);
  m.addChild(info);
  const hint = makeText('화면을 누르면 닫혀요', { size: 26, fill: C.cream });
  hint.position.set(540, 806 + y * k + 26);
  hint.alpha = 0.7;
  m.addChild(hint);
  return m;
}

/** 중앙 리본 배너 (승리/패배/알림) */
export async function showBanner(layer, text, { color = C.wine, sub = '', hold = 900 } = {}) {
  // 보드 위에 바로 얹으면 칸·카드와 겹친다 → 옅은 어둠막(모달) 위에 띄운다
  const m = modal(layer, { dim: 0.55 });
  const c = new Container();
  const y = overlayY(LAYOUT.lineY); // 띠 중심 = 전투선 시계 중심
  c.position.set(540, y);
  const rib = makeRibbon(text, { width: 640, height: 120, color, size: 64 });
  c.addChild(rib);
  if (sub) {
    const s = makeText(sub, { size: 34, fill: C.goldLight, stroke: 0x1a0810, strokeWidth: 6 });
    s.y = 100;
    c.addChild(s);
  }
  m.addChild(c);
  c.scale.set(0.2, 0.2);
  c.alpha = 0;
  await tween(320, (_t, e) => { c.scale.set(0.2 + 0.8 * e); c.alpha = Math.min(1, e * 2); }, ease.outBack);
  await wait(hold);
  await tween(240, (_t, e) => { c.alpha = 1 - e; c.y = y - 40 * e; });
  await m.close();
}

/** 동전(40)+틈(10)+숫자를 한 묶음으로 cx 에 가운데 정렬 */
function centerGold(coin, t, cx) {
  coin.x = cx - (50 + t.width) / 2 + 20;
  t.x = coin.x + 30;
}

/** 골드 표시줄(동전 + 숫자). set(v, spent) 로 갱신하면 숫자가 굴러가고 spent 만큼 '-N' 이 떠오른다 */
function goldReadout(m, x, y, gold) {
  const c = new Container();
  c.position.set(x, y);
  const coin = icon('coin', 40); coin.x = -44;
  const t = makeText(format(gold), { size: 40, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
  const center = () => centerGold(coin, t, 0);
  center();
  c.addChild(coin, t);
  m.addChild(c);
  let cur = gold;
  c.set = (v, spent = 0) => {
    const from = cur; cur = v;
    tween(400, (_t, e) => { t.text = format(Math.round(from + (v - from) * e)); center(); }, ease.outQuad);
    tween(260, (k) => coin.scale.set(1 + 0.4 * Math.sin(k * Math.PI)), ease.linear);
    if (spent) {
      const f = makeText(`-${spent}`, { size: 44, bold: true, fill: 0xff9a8a, stroke: 0x2a0a10, strokeWidth: 6 });
      f.position.set(60, -10);
      c.addChild(f);
      tween(800, (_k, e) => { f.y = -10 - 60 * e; f.alpha = 1 - e * e; }, ease.outCubic).then(() => f.destroy());
    }
  };
  return c;
}

/**
 * 카드 3택 1. faceDown=true 이면 타로 뒷면이 차례로 뒤집힌다(운명의 카드).
 * reroll={cost(), gold(), go(shownIds)} 를 주면 '다시 뽑기' 버튼이 생긴다(비용은 호출자가 관리, go 가 새 id 목록 또는 null 반환).
 * 카드가 1~3장이어도 가운데 정렬된다.
 * @returns {Promise<string>} 고른 카드 id
 */
export function chooseCard(layer, defs, ids, { title, sub = '', faceDown = false, color, reroll = null }) { // color 없으면 나무 명판
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.86, peek: true });
    const rib = makeRibbon(title, { width: 600, height: 96, color, size: 46 });
    rib.position.set(540, 470);
    const s = makeText(sub, { size: 32, fill: C.cream, wrap: 900 });
    s.position.set(540, 560);
    const hint = makeText('눌러서 고르기, 길게 눌러 상세 보기', { size: 30, fill: C.goldLight });
    hint.position.set(540, 1200);
    hint.visible = false;
    m.addChild(rib, s, hint);
    let views = [], current = ids, picked = false, busy = true;

    let rr = null, goldRow = null;
    const refreshCost = () => rr?.setCost(reroll.cost(), reroll.gold() >= reroll.cost());
    if (reroll) {
      rr = makeRerollButton({
        onTap: async () => {
          if (busy || picked) return;
          if (reroll.gold() < reroll.cost()) { sfx.deny(); rr.shake(); toast(layer, '골드가 부족해요', 1500); return; }
          const before = reroll.gold(), cost = reroll.cost();
          const next = reroll.go(current);
          if (!next) return;
          sfx.coin();
          goldRow.set(reroll.gold(), before - reroll.gold() || cost);
          refreshCost();
          await redeal(next);
        },
      });
      rr.position.set(540, 1320);
      goldRow = goldReadout(m, 540, 1440, reroll.gold());
      rr.visible = goldRow.visible = false;
      refreshCost();
      m.addChild(rr);
    }

    const deal = async (list) => {
      busy = true; current = list;
      views = list.map((id) => {
        const v = new CardView({ def: defs[id], level: 1 }, { faceUp: !faceDown, gems: false });
        v.position.set(540, 2400);
        v.scale.set(1.35);
        m.addChild(v);
        return v;
      });
      const n = views.length, off = (k) => k - (n - 1) / 2;
      // 등장: 아래에서 부채꼴로 펼쳐짐
      await Promise.all(views.map((v, k) => wait(k * 90).then(() => {
        sfx.draw();
        return tweenTo(v, { x: 540 + off(k) * 315, y: 900, rotation: off(k) * 0.06 }, 420, ease.outBack);
      })));
      if (faceDown) {
        await Promise.all(views.map((v, k) => wait(k * 90).then(() => { sfx.flip(); return v.flip(true, 320); })));
      }
      views.forEach((v) => {
        v.eventMode = 'static'; v.cursor = 'pointer';
        longPress(v, () => { if (!picked && !busy) { sfx.flip(); showInspect(layer, v.model); } });
        v.on('pointerover', () => !picked && tweenTo(v, { 'scale.x': 1.45, 'scale.y': 1.45 }, 120));
        v.on('pointerout', () => !picked && tweenTo(v, { 'scale.x': 1.35, 'scale.y': 1.35 }, 120));
        v.on('pointertap', async () => {
          if (picked || busy) return;
          picked = true;
          sfx.chime();
          if (rr) rr.visible = goldRow.visible = false;
          views.forEach((o) => { if (o !== v) tweenTo(o, { alpha: 0, y: 1100 }, 260); });
          await tweenTo(v, { x: 540, y: 880, rotation: 0, 'scale.x': 1.7, 'scale.y': 1.7 }, 300, ease.outBack);
          await wait(350);
          await m.close();
          resolve(v.def.id);
        });
      });
      hint.visible = true;
      if (rr) { rr.visible = goldRow.visible = true; refreshCost(); }
      busy = false;
    };
    // 다시 뽑기: 현재 카드가 아래로 사라지고 새 카드가 다시 (뒷면이면 뒷면으로) 펼쳐진다
    const redeal = async (next) => {
      busy = true;
      hint.visible = false;
      await Promise.all(views.map((v) => tweenTo(v, { y: 2400, alpha: 0, rotation: 0 }, 260, ease.inQuad)));
      views.forEach((v) => v.destroy({ children: true }));
      await deal(next);
    };
    deal(ids);
  });
}

/** 선택지 3택 1 (칙령/축복) */
export function chooseOption(layer, options, { title, sub = '' }) {
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.86, peek: true });
    const rib = makeRibbon(title, { width: 620, height: 96, size: 46 });
    rib.position.set(540, 420);
    const s = makeText(sub, { size: 32, fill: C.cream });
    s.position.set(540, 510);
    m.addChild(rib, s);
    options.forEach((op, k) => {
      const c = new Container();
      c.position.set(540, 700 + k * 270);
      const p = makePanel(860, 230);
      const em = new Sprite(getEmblem(op.icon));
      em.anchor.set(0.5); em.tint = C.goldDark; em.scale.set(0.9); em.x = -320;
      const n = makeText(op.name, { size: 44, bold: true, fill: C.wine, anchor: [0, 0.5] });
      n.position.set(-230, -32);
      const d = makeText(op.desc, { size: 32, fill: C.ink, anchor: [0, 0.5], align: 'left' });
      d.position.set(-230, 34);
      c.addChild(p, em, n, d);
      c.eventMode = 'static'; c.cursor = 'pointer';
      c.scale.set(0.8); c.alpha = 0;
      wait(120 + k * 100).then(() => tween(260, (_t, e) => { c.alpha = e; c.scale.set(0.8 + 0.2 * e); }, ease.outBack));
      c.on('pointerdown', () => c.scale.set(0.96));
      c.on('pointerupoutside', () => c.scale.set(1));
      c.on('pointertap', async () => {
        sfx.chime();
        await tweenTo(c, { 'scale.x': 1.06, 'scale.y': 1.06 }, 140, ease.outBack);
        await m.close();
        resolve(op);
      });
      m.addChild(c);
    });
  });
}

/** 보석상: 카드 4장 진열, 살수록 가격 상승. 다시 뽑기(골드, 런 내내 점점 비쌈) */
export function showShop(layer, run, { onBuy, onReroll }) {
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.9, peek: true });
    const rib = makeRibbon('보석상', { width: 520, height: 96, size: 50 });
    rib.position.set(540, 300);
    const s = makeText('산 카드는 손패와 풀에 들어가요. 길게 누르면 상세 보기', { size: 30, fill: C.cream });
    s.position.set(540, 390);
    const goldT = makeText('', { size: 40, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    goldT.y = 460;
    const coin = icon('coin', 40);
    coin.y = 460;
    m.addChild(rib, s, goldT, coin);
    const grid = new Container();
    m.addChild(grid);
    let items = [], shown = [], busy = false;
    // 살 수 없는 카드와 가격표는 채도 0 (회색)
    const gray = new ColorMatrixFilter();
    gray.desaturate();
    gray.resolution = 'inherit';
    gray.antialias = 'inherit';
    const refresh = () => {
      goldT.text = `${format(run.gold)}`;
      centerGold(coin, goldT, 540);
      rr.setCost(run.shopRerollCost(), run.gold >= run.shopRerollCost());
      for (const it of items) {
        if (it.sold) continue;
        const price = run.shopPrice();
        it.price.text = `${price}`;
        const can = run.gold >= price;
        it.v.filters = it.tag.filters = can ? [] : [gray];
      }
    };
    const stock = (ids) => {
      shown = ids;
      grid.removeChildren().forEach((c) => c.destroy({ children: true }));
      items = [];
      ids.forEach((id, k) => {
        const v = new CardView({ def: run.defs[id], level: 1 }, { gems: false });
        const x = 300 + (k % 2) * 480, y = 780 + Math.floor(k / 2) * 480;
        v.position.set(x, y);
        v.scale.set(1.25);
        const tag = new Container();
        tag.position.set(x, y + 218); // 카드(1.25배, 빛 포함 높이 360) 아래로 떨어지게
        tag.addChild(darkPlate(150, 56, 28, 0.95));
        const ci = icon('coin', 30); ci.x = -36;
        const price = makeText('', { size: 32, bold: true, fill: C.goldLight }); price.x = 14;
        tag.addChild(ci, price);
        const it = { v, price, sold: false, tag };
        items.push(it);
        v.eventMode = 'static'; v.cursor = 'pointer';
        longPress(v, () => { if (!busy) { sfx.flip(); showInspect(layer, v.model); } });
        v.on('pointertap', async () => {
          if (busy) return;
          if (it.sold || run.gold < run.shopPrice()) { sfx.deny(); return; }
          busy = true; // 연출 중에 떠나기를 누르면 닫힌 창을 갱신하게 된다
          const card = run.buy(id);
          it.sold = true;
          sfx.coin();
          price.text = '품절';
          onBuy?.(card, v);
          await tweenTo(v, { alpha: 0.25, 'scale.x': 1.1, 'scale.y': 1.1 }, 200);
          refresh();
          busy = false;
        });
        grid.addChild(v, tag);
      });
    };
    const rr = makeRerollButton({
      onTap: async () => {
        if (busy) return;
        const cost = run.shopRerollCost();
        if (run.gold < cost) { sfx.deny(); rr.shake(); toast(layer, '골드가 부족해요', 1530); return; }
        busy = true;
        const next = run.rerollShop(shown);
        sfx.coin();
        onReroll?.(cost);
        const f = makeText(`-${cost}`, { size: 44, bold: true, fill: 0xff9a8a, stroke: 0x2a0a10, strokeWidth: 6 });
        f.position.set(640, 440);
        m.addChild(f);
        tween(800, (_k, e) => { f.y = 440 - 60 * e; f.alpha = 1 - e * e; }, ease.outCubic).then(() => f.destroy());
        tween(260, (k) => coin.scale.set(1 + 0.4 * Math.sin(k * Math.PI)), ease.linear);
        await tween(200, (_t, e) => { grid.alpha = 1 - e; }, ease.linear);
        stock(next);
        refresh();
        sfx.draw();
        await tween(260, (_t, e) => { grid.alpha = e; grid.scale.set(1); }, ease.outCubic);
        busy = false;
      },
    });
    rr.position.set(540, 1610);
    m.addChild(rr);
    const leave = makeButton('떠나기', { width: 380, height: 104, onTap: async () => { if (busy) return; busy = true; await m.close(); resolve(); } }); // 닫는 동안 다시 뽑기·구매를 막는다
    leave.position.set(540, 1760);
    m.addChild(leave);
    stock(run.shopOffer());
    refresh();
  });
}

/** 일차 시계 (일차 진행 연출) */
export async function showClock(layer, day, { title, sub, onTick }) {
  const m = modal(layer, { dim: 0.85 });
  const dial = new ClockDial(300);
  dial.position.set(540, 860);
  dial.setDay(Math.max(0, day - 1));
  dial.scale.set(0.8);
  const t = makeText(title, { size: 72, bold: true, fill: C.goldLight, title: false });
  t.position.set(540, 410);
  const s = makeText(sub, { size: 36, fill: C.cream });
  s.position.set(540, 1290);
  m.addChild(dial, t, s);
  await tween(300, (_t, e) => dial.scale.set(0.8 + 0.2 * e), ease.outBack);
  await dial.animateTo(day, 900, onTick);
  sfx.chime();
  await wait(700);
  await m.close();
}
