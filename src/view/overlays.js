// 모달 오버레이: 확대 보기, 결과 리본, 운명의 카드(3택1), 칙령 선택, 보석상, 일차 시계
import { Container, Graphics } from 'pixi.js';
import { sfx } from '../core/sfx.js';
import { format } from '../core/bignum.js';
import { KEYWORDS, TYPE_KO } from '../data/keywords.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { buildingText, isTurret } from '../logic/stats.js';
import { actionCount, RULES } from '../logic/combat.js';
import { C } from './theme.js';
import { pick, STAGE } from './layout.js';
import { makeText, makePanel, makeButton, makeRibbon, makeRerollButton, icon, darkPlate, toast } from './ui.js';
import { CardView, CW, CH } from './CardView.js';
import { ClockDial } from './ClockDial.js';
import { getEmblem } from '../assets/AssetLoader.js';
import { tween, tweenTo, wait, ease } from './tween.js';
import { Sprite } from 'pixi.js';

// 열려 있는 모달 스택 (안드로이드 뒤로가기용). 닫는 중/파괴된 항목은 조회 때 걸러낸다.
const openModals = [];

/** 스테이지 가로 중앙 (세로 540 / 가로 960) */
const cx = () => STAGE.w / 2;

/** 이 레이어에 열려 있는(닫는 중이 아닌) 모달이 있는가 */
export function hasOpenModal(layer) {
  return openModals.some((m) => !m.destroyed && !m.closing && m.parent === layer);
}

/**
 * 뒤로가기 처리: 열린 모달이 있으면 true(처리됨). 맨 위 모달이 backClose 를 가졌으면 그것을 실행한다.
 * 선택지(보상·칙령 등)처럼 backClose 가 없는 모달은 닫지 않고 무시만 한다.
 */
export function handleModalBack() {
  for (let i = openModals.length - 1; i >= 0; i--) {
    const m = openModals[i];
    if (m.destroyed || m.closing) { openModals.splice(i, 1); continue; }
    m.backClose?.();
    return true;
  }
  return false;
}

/** 반투명 배경 + 페이드 인. close() 로 페이드 아웃 후 제거. backClose: 뒤로가기로 닫을 때 부를 함수(생략 시 tapClose 면 close) */
export function modal(layer, { dim = 0.78, tapClose = false, peek = false, backClose } = {}) {
  const m = new Container();
  const bg = new Graphics().rect(-2000, -2000, 6000, 6000).fill({ color: 0x0a0410, alpha: dim }); // 오버레이 레이어가 fitPortrait 로 축소·이동돼도 스테이지 전체를 덮는다
  bg.eventMode = 'static';
  m.addChild(bg);
  m.alpha = 0;
  layer.addChild(m);
  tween(200, (_t, e) => { m.alpha = e; });
  m.close = () => { // 여러 번 불려도 한 번만 닫는다
    m._closing ??= (async () => {
      m.closing = true;
      await tween(180, (_t, e) => { m.alpha = 1 - e; });
      m.destroy({ children: true });
    })();
    return m._closing;
  };
  if (tapClose) bg.on('pointertap', () => m.close());
  m.backClose = backClose ?? (tapClose ? () => m.close() : null);
  openModals.push(m);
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
  hint.position.set(cx(), pick(1862, 1042));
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

/** 카드 상세 보기 (길게 누르기) */
export function showInspect(layer, model) {
  const m = modal(layer, { tapClose: true });
  m.eventMode = 'static';
  m.on('pointertap', () => m.close());
  const def = model.def;
  const v = new CardView({ ...model });
  v.position.set(pick(540, 500), pick(600, 540));
  m.addChild(v);
  const zoom = pick(0.9, 1.05);
  tween(260, (_t, e) => v.scale.set(1 + zoom * e), ease.outBack);
  // 가로: 오른쪽 열(col)에 설명 패널들을 쌓는다. 세로는 col 이 항등이라 좌표가 그대로.
  const col = new Container();
  m.addChild(col);

  const lines = [];
  const pr = PRINCESS_BY_ID[def.princess];
  lines.push(`${pr.title} · ${TYPE_KO[def.type]}${model.level > 1 ? ` · 레벨 ${format(model.level)}` : ''}`);
  const st = model.stats ?? def.stats;
  if (def.type === 'unit') lines.push(`체력 ${format(st.hp)}   공격 ${format(st.atk)}   충성 ${format(st.loyalty)}   속도 ${format(st.speed)}`);
  if (isTurret(def)) lines.push(`체력 ${format(st.hp)}   공격 ${format(st.atk)}   속도 ${format(st.speed)}`);
  if (def.type === 'unit' || isTurret(def)) {
    const n = actionCount({ speed: st.speed, kw: st.kw ?? { ...def.kw, ...(model.kw ?? {}) } });
    const over = n > RULES.maxActions ? ` · 최대 ${RULES.maxActions}회, 초과분은 피해 ×${+(n / RULES.maxActions).toFixed(2)}` : '';
    lines.push(`공격 횟수 ×${format(n)} (속도 ${format(st.speed)} · ${RULES.speedPerAction}마다 +1${st.kw?.haste || def.kw?.haste ? ' · 신속 +1' : ''})${over}`);
  }
  if (def.type === 'building') lines.push(buildingText(def, model.level ?? 1));
  if (def.type === 'spell') lines.push(def.text);
  if (def.type !== 'spell') lines.push(`“${def.text}”`);
  const txt = makeText(lines.join('\n'), { size: 30, fill: C.ink, wrap: 800, lineHeight: 46 });
  if (txt.height > 400) txt.scale.set(400 / txt.height);
  const top = pick(880, 110), ph = Math.max(180, txt.height + 70);
  const panel = makePanel(920, ph);
  panel.position.set(540, top + ph / 2);
  txt.position.set(540, top + ph / 2);
  col.addChild(panel, txt);
  let bottom = top + ph;

  // 키워드 설명: 확대 카드 아래에 이름 + 한 줄 설명
  const kw = model.stats?.kw ?? { ...def.kw, ...(model.kw ?? {}) };
  const ks = Object.entries(kw).filter(([k]) => KEYWORDS[k]);
  if (ks.length) {
    const box = new Container();
    let y = 0;
    for (const [k, val] of ks) {
      const K = KEYWORDS[k];
      const n = makeText(`【${K.ko}${K.val ? ' ' + format(val) : ''}】`, { size: 32, bold: true, fill: C.wine, anchor: [0, 0] });
      const d = makeText(K.desc.replace('X', format(val)), { size: 28, fill: C.ink, anchor: [0, 0], align: 'left', wrap: 800, lineHeight: 38 });
      n.position.set(0, y); d.position.set(0, y + 40);
      box.addChild(n, d);
      y += 40 + d.height + 18;
    }
    const kh = y + 52;
    const kp = makePanel(920, kh);
    kp.position.set(540, bottom + 24 + kh / 2);
    box.position.set(540 - 385, bottom + 24 + 34);
    col.addChild(kp, box);
    bottom += 24 + kh;
  }
  if (STAGE.landscape) { // 오른쪽 열 중심 x=1340, 높이가 넘치면 위쪽 기준으로 축소
    const s = Math.min(1, 900 / (bottom - top));
    col.scale.set(s);
    col.position.set(1340 - 540 * s, top * (1 - s));
  }
  const hint = makeText('화면을 누르면 닫혀요', { size: 26, fill: C.cream });
  hint.position.set(cx(), pick(Math.min(1880, bottom + 40), 1040));
  hint.alpha = 0.7;
  m.addChild(hint);
  return m;
}

/** 중앙 리본 배너 (승리/패배/알림) */
export async function showBanner(layer, text, { color = C.wine, sub = '', hold = 900 } = {}) {
  const c = new Container();
  const by = pick(860, 540);
  c.position.set(cx(), by);
  const rib = makeRibbon(text, { width: 640, height: 120, color, size: 64 });
  c.addChild(rib);
  if (sub) {
    const s = makeText(sub, { size: 34, fill: C.goldLight, stroke: 0x1a0810, strokeWidth: 6 });
    s.y = 100;
    c.addChild(s);
  }
  layer.addChild(c);
  c.scale.set(0.2, 0.2);
  c.alpha = 0;
  await tween(320, (_t, e) => { c.scale.set(0.2 + 0.8 * e); c.alpha = Math.min(1, e * 2); }, ease.outBack);
  await wait(hold);
  await tween(240, (_t, e) => { c.alpha = 1 - e; c.y = by - 40 * e; });
  c.destroy({ children: true });
}

/** 골드 표시줄(동전 + 숫자). set(v, spent) 로 갱신하면 숫자가 굴러가고 spent 만큼 '-N' 이 떠오른다 */
function goldReadout(m, x, y, gold) {
  const c = new Container();
  c.position.set(x, y);
  const coin = icon('coin', 40); coin.x = -44;
  const t = makeText(format(gold), { size: 40, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
  t.x = -14;
  c.addChild(coin, t);
  m.addChild(c);
  let cur = gold;
  c.set = (v, spent = 0) => {
    const from = cur; cur = v;
    tween(400, (_t, e) => { t.text = format(Math.round(from + (v - from) * e)); }, ease.outQuad);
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
export function chooseCard(layer, defs, ids, { title, sub = '', faceDown = false, color = C.wine, reroll = null }) {
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.86, peek: true });
    const rib = makeRibbon(title, { width: 600, height: 96, color, size: 46 });
    rib.position.set(cx(), pick(470, 110));
    const s = makeText(sub, { size: 32, fill: C.cream, wrap: 900 });
    s.position.set(cx(), pick(560, 195));
    const hint = makeText('카드를 눌러 고르세요', { size: 30, fill: C.goldLight });
    hint.position.set(cx(), pick(1200, 790));
    const CARD_Y = pick(900, 520), SC = pick(1.35, 1.45), SC_HOVER = pick(1.45, 1.55), SC_PICK = pick(1.7, 1.85), GAP = pick(315, 400);
    hint.visible = false;
    m.addChild(rib, s, hint);
    let views = [], current = ids, picked = false, busy = true, revealed = !faceDown, skipFlip = false;

    let rr = null, goldRow = null;
    const refreshCost = () => rr?.setCost(reroll.cost(), reroll.gold() >= reroll.cost());
    if (reroll) {
      rr = makeRerollButton({
        onTap: async () => {
          if (busy || picked) return;
          if (reroll.gold() < reroll.cost()) { rr.shake(); toast(layer, '골드가 부족해요', pick(1500, 1511)); return; }
          const before = reroll.gold(), cost = reroll.cost();
          const next = reroll.go(current);
          if (!next) return;
          sfx.coin();
          goldRow.set(reroll.gold(), before - reroll.gold() || cost);
          refreshCost();
          await redeal(next);
        },
      });
      rr.position.set(pick(540, 790), pick(1320, 925));
      goldRow = goldReadout(m, pick(540, 1220), pick(1440, 925), reroll.gold());
      rr.visible = goldRow.visible = false;
      refreshCost();
      m.addChild(rr);
    }

    const deal = async (list) => {
      busy = true; current = list;
      views = list.map((id) => {
        const v = new CardView({ def: defs[id], level: 1 }, { faceUp: !faceDown });
        v.position.set(cx(), pick(1900, 1300));
        v.scale.set(SC);
        m.addChild(v);
        return v;
      });
      const n = views.length, off = (k) => k - (n - 1) / 2;
      // 등장: 아래에서 부채꼴로 펼쳐짐
      await Promise.all(views.map((v, k) => wait(k * 90).then(() => {
        sfx.draw();
        return tweenTo(v, { x: cx() + off(k) * GAP, y: CARD_Y, rotation: off(k) * 0.06 }, 420, ease.outBack);
      })));
      revealed = !faceDown; skipFlip = false;
      views.forEach((v) => {
        v.eventMode = 'static'; v.cursor = 'pointer';
        v.on('pointerover', () => revealed && !picked && tweenTo(v, { 'scale.x': SC_HOVER, 'scale.y': SC_HOVER }, 120));
        v.on('pointerout', () => revealed && !picked && tweenTo(v, { 'scale.x': SC, 'scale.y': SC }, 120));
        v.on('pointertap', async () => {
          if (!revealed) { skipFlip = true; return; } // 뒤집는 중 탭: 남은 카드를 한꺼번에 공개
          if (picked || busy) return;
          picked = true;
          sfx.chime();
          if (rr) rr.visible = goldRow.visible = false;
          views.forEach((o) => { if (o !== v) tweenTo(o, { alpha: 0, y: 1100 }, 260); });
          await tweenTo(v, { x: cx(), y: CARD_Y - pick(20, 0), rotation: 0, 'scale.x': SC_PICK, 'scale.y': SC_PICK }, 300, ease.outBack);
          await wait(350);
          await m.close();
          resolve(v.def.id);
        });
      });
      if (faceDown) {
        const rest = [];
        for (const v of views) {
          if (skipFlip) { rest.push(v.flip(true, 160)); continue; }
          sfx.flip(); await v.flip(true, 320);
        }
        if (rest.length) { sfx.flip(); await Promise.all(rest); }
        revealed = true;
      }
      hint.visible = true;
      if (rr) { rr.visible = goldRow.visible = true; refreshCost(); }
      busy = false;
    };
    // 다시 뽑기: 현재 카드가 아래로 사라지고 새 카드가 다시 (뒷면이면 뒷면으로) 펼쳐진다
    const redeal = async (next) => {
      busy = true;
      hint.visible = false;
      await Promise.all(views.map((v) => tweenTo(v, { y: pick(1900, 1300), alpha: 0, rotation: 0 }, 260, ease.inQuad)));
      views.forEach((v) => v.destroy({ children: true }));
      await deal(next);
    };
    deal(ids);
  });
}

/** 선택지 3택 1 (칙령/축복) */
export function chooseOption(layer, options, { title, sub = '' }) {
  return new Promise((resolve) => {
    let picked = false;
    const m = modal(layer, { dim: 0.86, peek: true });
    const rib = makeRibbon(title, { width: 620, height: 96, size: 46 });
    rib.position.set(cx(), pick(420, 170));
    const s = makeText(sub, { size: 32, fill: C.cream });
    s.position.set(cx(), pick(510, 255));
    m.addChild(rib, s);
    options.forEach((op, k) => {
      const c = new Container();
      let p, em, n, d;
      if (STAGE.landscape) { // 가로: 세 장을 나란히 (세로 카드형)
        c.position.set(cx() + (k - (options.length - 1) / 2) * 590, 600);
        p = makePanel(550, 500);
        em = new Sprite(getEmblem(op.icon));
        em.anchor.set(0.5); em.tint = C.goldDark; em.scale.set(1.4); em.y = -150;
        n = makeText(op.name, { size: 52, bold: true, fill: C.wine });
        n.position.set(0, -20);
        d = makeText(op.desc, { size: 38, fill: C.ink, wrap: 440, lineHeight: 50 });
        d.position.set(0, 90);
      } else {
        c.position.set(540, 700 + k * 270);
        p = makePanel(860, 230);
        em = new Sprite(getEmblem(op.icon));
        em.anchor.set(0.5); em.tint = C.goldDark; em.scale.set(0.9); em.x = -320;
        n = makeText(op.name, { size: 44, bold: true, fill: C.wine, anchor: [0, 0.5] });
        n.position.set(-230, -32);
        d = makeText(op.desc, { size: 32, fill: C.ink, anchor: [0, 0.5] });
        d.position.set(-230, 34);
      }
      c.addChild(p, em, n, d);
      c.eventMode = 'static'; c.cursor = 'pointer';
      c.scale.set(0.8); c.alpha = 0;
      wait(120 + k * 100).then(() => tween(260, (_t, e) => { c.alpha = e; c.scale.set(0.8 + 0.2 * e); }, ease.outBack));
      c.on('pointerdown', () => c.scale.set(0.96));
      c.on('pointerupoutside', () => c.scale.set(1));
      c.on('pointertap', async () => {
        if (picked) return;
        picked = true;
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
    rib.position.set(cx(), pick(300, 90));
    const s = makeText('산 카드는 손패와 카드 풀에 들어가요', { size: 30, fill: C.cream });
    s.position.set(cx(), pick(390, 165));
    const goldY = pick(460, 225);
    const goldT = makeText('', { size: 40, bold: true, fill: C.goldLight });
    goldT.position.set(cx() + 20, goldY);
    const coin = icon('coin', 40);
    coin.position.set(cx() - 60, goldY);
    m.addChild(rib, s, goldT, coin);
    const grid = new Container();
    m.addChild(grid);
    let items = [], shown = [], busy = false;
    const refresh = () => {
      goldT.text = `${format(run.gold)}`;
      rr.setCost(run.shopRerollCost(), run.gold >= run.shopRerollCost());
      for (const it of items) {
        if (it.sold) continue;
        const price = run.shopPrice();
        it.price.text = `${price}`;
        const can = run.gold >= price;
        it.v.alpha = can ? 1 : 0.55;
      }
    };
    const stock = (ids) => {
      shown = ids;
      grid.removeChildren().forEach((c) => c.destroy({ children: true }));
      items = [];
      ids.forEach((id, k) => {
        const v = new CardView({ def: run.defs[id], level: 1 });
        const x = pick(300 + (k % 2) * 480, cx() + (k - 1.5) * 400), y = pick(780 + Math.floor(k / 2) * 480, 500);
        v.position.set(x, y);
        v.scale.set(pick(1.25, 1.45));
        const tag = new Container();
        tag.position.set(x, y + pick(205, 238));
        tag.addChild(darkPlate(150, 56, 28, 0.95));
        const ci = icon('coin', 30); ci.x = -36;
        const price = makeText('', { size: 32, bold: true, fill: C.goldLight }); price.x = 14;
        tag.addChild(ci, price);
        const it = { v, price, sold: false, tag };
        items.push(it);
        v.eventMode = 'static'; v.cursor = 'pointer';
        v.on('pointertap', async () => {
          if (busy) return;
          if (it.sold) return; // 품절: 조용히 무시
          if (run.gold < run.shopPrice()) { sfx.click(); rr.shake(); toast(layer, '골드가 부족해요', pick(1530, 1440)); return; }
          const card = run.buy(id);
          it.sold = true;
          sfx.coin();
          price.text = '품절';
          onBuy?.(card, v);
          await tweenTo(v, { alpha: 0.25, 'scale.x': 1.1, 'scale.y': 1.1 }, 200);
          refresh();
        });
        grid.addChild(v, tag);
      });
    };
    const rr = makeRerollButton({
      onTap: async () => {
        if (busy) return;
        const cost = run.shopRerollCost();
        if (run.gold < cost) { rr.shake(); toast(layer, '골드가 부족해요', pick(1530, 1440)); return; }
        busy = true;
        const next = run.rerollShop(shown);
        sfx.coin();
        onReroll?.(cost);
        const f = makeText(`-${cost}`, { size: 44, bold: true, fill: 0xff9a8a, stroke: 0x2a0a10, strokeWidth: 6 });
        f.position.set(cx() + 100, goldY - 20);
        m.addChild(f);
        tween(800, (_k, e) => { f.y = goldY - 20 - 60 * e; f.alpha = 1 - e * e; }, ease.outCubic).then(() => f.destroy());
        tween(260, (k) => coin.scale.set(1 + 0.4 * Math.sin(k * Math.PI)), ease.linear);
        await tween(200, (_t, e) => { grid.alpha = 1 - e; }, ease.linear);
        stock(next);
        refresh();
        sfx.draw();
        await tween(260, (_t, e) => { grid.alpha = e; grid.scale.set(1); }, ease.outCubic);
        busy = false;
      },
    });
    rr.position.set(pick(540, cx() - 250), pick(1610, 920));
    m.addChild(rr);
    const leave = makeButton('떠나기', { width: 380, height: 104, onTap: async () => { if (busy) return; await m.close(); resolve(); } });
    leave.position.set(pick(540, cx() + 330), pick(1760, 920));
    m.addChild(leave);
    stock(run.shopOffer());
    refresh();
  });
}

/** 일차 시계 (일차 진행 연출) */
export async function showClock(layer, day, { title, sub, onTick }) {
  const m = modal(layer, { dim: 0.85 });
  const dial = new ClockDial(300);
  dial.position.set(cx(), pick(860, 555));
  dial.setDay(Math.max(0, day - 1));
  dial.scale.set(0.8);
  const t = makeText(title, { size: 72, bold: true, fill: C.goldLight, title: false });
  t.position.set(cx(), pick(410, 95));
  const s = makeText(sub, { size: 36, fill: C.cream });
  s.position.set(cx(), pick(1290, 1010));
  m.addChild(dial, t, s);
  await tween(300, (_t, e) => dial.scale.set(0.8 + 0.2 * e), ease.outBack);
  await dial.animateTo(day, 900, onTick);
  sfx.chime();
  await wait(700);
  await m.close();
}

export { CW, CH };
