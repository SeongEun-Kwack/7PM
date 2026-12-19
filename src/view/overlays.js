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

/** 모달 머리 공통 y (제목 리본, 부제, 골드). 보상, 이벤트, 상점이 같은 자리를 쓴다 */
const MODAL_HEAD = { get rib() { return pick(330, 120); }, get sub() { return pick(420, 200); }, get gold() { return pick(480, 250); } };

/** 어둡게 깔린 손패와 섞이지 않도록 반투명 어두운 pill 위에 올린 힌트 글자 */
function hintPill(str, { size = 26, fill = C.cream } = {}) {
  const t = makeText(str, { size, fill });
  const w = t.width + 48, h = size + 26;
  const c = new Container();
  c.addChild(new Graphics().roundRect(-w / 2, -h / 2, w, h, h / 2).fill({ color: 0x0a0410, alpha: 0.85 }), t);
  return c;
}

const LONG_PRESS = 430; // ms (HandView 와 같은 값)
/** 카드 선택용 입력: 짧은 탭 = onTap, 길게 누르기 = onLong (길게 눌렀으면 탭은 무시) */
function pressable(v, { onTap, onLong }) {
  let timer = null, long = false;
  const stop = () => { if (timer) { clearTimeout(timer); timer = null; } };
  v.eventMode = 'static'; v.cursor = 'pointer';
  v.on('pointerdown', () => { long = false; stop(); timer = setTimeout(() => { timer = null; long = true; onLong?.(); }, LONG_PRESS); });
  v.on('pointerup', stop);
  v.on('pointerupoutside', stop);
  v.on('destroyed', stop);
  v.on('pointertap', () => { if (long) { long = false; return; } onTap?.(); });
}

/** 선택된 카드 뒤에 깔리는 금색 테두리/글로우 (카드 자식, 처음엔 숨김) */
function addPickGlow(v) {
  const g = new Graphics();
  g.roundRect(-CW / 2 - 14, -CH / 2 - 14, CW + 28, CH + 28, 22).fill({ color: C.goldLight, alpha: 0.35 });
  g.roundRect(-CW / 2 - 6, -CH / 2 - 6, CW + 12, CH + 12, 16).stroke({ color: C.goldLight, width: 5, alpha: 0.95 });
  g.visible = false;
  v.addChildAt(g, 0);
  return g;
}

/** 확정 버튼: [라벨 (동전) 비용]. cost 가 null 이면 비용칩 없음. 부족하면 비용이 붉게 */
function makeConfirmButton(label, { width = 420, onTap, withCost = false } = {}) {
  const b = /** @type {any} */ (makeRerollButton({ width, onTap }));
  b.setLabel(label);
  const chip = b.children[0].children[3], num = chip.children[2];
  if (!withCost) { chip.visible = false; b.children[0].children[2].x = 0; }
  b.setPrice = (cost, affordable) => { num.text = `${cost}`; num.style.fill = affordable ? C.goldLight : 0xff8a7a; b.alpha = affordable ? 1 : 0.6; };
  return b;
}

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
  const hint = hintPill('빈 곳을 길게 누르면 보드 보기');
  hint.position.set(cx(), pick(1862, 1042));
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
  // 설명 패널 묶음(col): 패널 중심이 col 의 x=0. 세로는 x=540, 가로는 카드와 한 묶음으로 가로 정중앙에 놓는다.
  const col = new Container();
  m.addChild(col);
  const PWD = pick(920, 800); // 가로 패널 폭 760~860
  const INNER_W = PWD - 152;

  const lines = [];
  const pr = PRINCESS_BY_ID[def.princess];
  lines.push(`${pr.title}, ${TYPE_KO[def.type]}${model.level > 1 ? `, 레벨 ${format(model.level)}` : ''}`);
  const st = model.stats ?? def.stats;
  if (def.type === 'unit') lines.push(`체력 ${format(st.hp)}   공격 ${format(st.atk)}   충성 ${format(st.loyalty)}   속도 ${format(st.speed)}`);
  if (isTurret(def)) lines.push(`체력 ${format(st.hp)}   공격 ${format(st.atk)}   속도 ${format(st.speed)}`);
  if (def.type === 'unit' || isTurret(def)) {
    const n = actionCount({ speed: st.speed, kw: st.kw ?? { ...def.kw, ...(model.kw ?? {}) } });
    const over = n > RULES.maxActions ? `, 최대 ${RULES.maxActions}회, 초과분은 피해 ×${+(n / RULES.maxActions).toFixed(2)}` : '';
    lines.push(`공격 횟수 ×${format(n)} (속도 ${format(st.speed)}, ${RULES.speedPerAction}마다 +1${st.kw?.haste || def.kw?.haste ? ', 신속 +1' : ''})${over}`);
  }
  if (def.type === 'building') lines.push(buildingText(def, model.level ?? 1));
  if (def.type === 'spell') lines.push(def.text);
  if (def.type !== 'spell') lines.push(`“${def.text}”`);
  const txt = makeText(lines.join('\n'), { size: 30, fill: C.ink, wrap: INNER_W, lineHeight: 46 });
  if (txt.height > 400) txt.scale.set(400 / txt.height);
  const top = pick(880, 0), ph = Math.max(180, txt.height + 112); // 상하 안전 여백 56
  const panel = makePanel(PWD, ph);
  panel.position.set(0, top + ph / 2);
  txt.position.set(0, top + ph / 2);
  col.addChild(panel, txt);
  let bottom = top + ph;

  // 키워드 설명: 이름 + 한 줄 설명
  const kw = model.stats?.kw ?? { ...def.kw, ...(model.kw ?? {}) };
  const ks = Object.entries(kw).filter(([k]) => KEYWORDS[k]);
  if (ks.length) {
    const box = new Container();
    let y = 0;
    for (const [k, val] of ks) {
      const K = KEYWORDS[k];
      const n = makeText(`【${K.ko}${K.val ? ' ' + format(val) : ''}】`, { size: 32, bold: true, fill: C.wine, anchor: [0, 0] });
      const d = makeText(K.desc.replace('X', format(val)), { size: 28, fill: C.ink, anchor: [0, 0], align: 'left', wrap: INNER_W, lineHeight: 38 });
      n.position.set(0, y); d.position.set(0, y + 40);
      box.addChild(n, d);
      y += 40 + d.height + 18;
    }
    const kh = Math.max(120, y - 18 + 112); // 마지막 줄 간격 제외, 상하 안전 여백 56
    const kp = makePanel(PWD, kh);
    kp.position.set(0, bottom + 24 + kh / 2);
    box.position.set(kp.x + kp.inner.x, bottom + 24 + kp.inner.y + kh / 2);
    col.addChild(kp, box);
    bottom += 24 + kh;
  }
  if (STAGE.landscape) {
    // 카드와 패널 묶음의 중심을 x 960 에. 패널 열은 카드 기준 세로 중앙(상단 최소 150), 넘치면 축소
    const CARD_Y = 540, GAP = 56;
    const s = Math.min(1, 890 / (bottom - top));
    const cardW = CW * (1 + zoom), colW = PWD * s;
    const left = cx() - (cardW + GAP + colW) / 2;
    v.x = left + cardW / 2; v.y = CARD_Y;
    col.scale.set(s);
    col.position.set(left + cardW + GAP + colW / 2, Math.max(150, CARD_Y - ((bottom - top) * s) / 2) - top * s);
  } else {
    col.position.set(540, 0);
  }
  const hint = hintPill('화면을 누르면 닫혀요');
  hint.position.set(cx(), pick(Math.min(1880, bottom + 40), 1040));
  m.addChild(hint);
  return m;
}

/** 중앙 리본 배너 (승리/패배/알림) */
export async function showBanner(layer, text, { color = C.wine, sub = '', hold = 900 } = {}) {
  const c = new Container();
  const by = pick(860, 540);
  c.position.set(cx(), by);
  // 화면 전폭 어두운 띠 (배너와 함께 페이드), 어수선한 배경 위에서도 리본이 읽히게
  const band = new Graphics().rect(-3000, -135, 6000, 270).fill({ color: 0x0a0410, alpha: 0.6 });
  band.position.set(cx(), by + 30);
  band.alpha = 0;
  layer.addChild(band);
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
  await tween(320, (_t, e) => { c.scale.set(0.2 + 0.8 * e); c.alpha = Math.min(1, e * 2); band.alpha = Math.min(1, e * 2); }, ease.outBack);
  await wait(hold);
  await tween(240, (_t, e) => { c.alpha = 1 - e; band.alpha = 1 - e; c.y = by - 40 * e; });
  band.destroy();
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
 * 카드를 탭하면 선택(위로 떠오르고 금색 테두리), 확정 버튼 또는 선택된 카드를 다시 탭하면 확정.
 * 길게 누르면 확대(showInspect), 닫으면 이 선택 화면으로 돌아온다. 뒤집히기 전에는 선택/확대 불가.
 * reroll={cost(), gold(), go(shownIds)} 를 주면 '다시 뽑기' 버튼이 생긴다(비용은 호출자가 관리, go 가 새 id 목록 또는 null 반환).
 * 카드가 1~3장이어도 가운데 정렬된다.
 * @returns {Promise<string>} 고른 카드 id
 */
export function chooseCard(layer, defs, ids, { title, sub = '', faceDown = false, color = C.wine, reroll = null, confirmLabel = '포섭하기' }) {
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.86, peek: true });
    const rib = makeRibbon(title, { width: 600, height: 96, color, size: 46 });
    rib.position.set(cx(), MODAL_HEAD.rib);
    const s = makeText(sub, { size: 32, fill: C.cream, wrap: 900 });
    s.position.set(cx(), MODAL_HEAD.sub);
    const BTN_Y = pick(1235, 790);
    const hint = hintPill('카드를 눌러 고르고, 길게 눌러 확대', { size: 30, fill: C.goldLight });
    hint.position.set(cx(), BTN_Y);
    const CARD_Y = pick(900, 520), SC = pick(1.35, 1.45), SC_HOVER = pick(1.42, 1.52), SC_SEL = pick(1.5, 1.6), SC_PICK = pick(1.7, 1.85), GAP = pick(315, 400), LIFT = 30;
    hint.visible = false;
    const confirmBtn = makeConfirmButton(confirmLabel, { width: 440, onTap: () => confirm() });
    confirmBtn.position.set(cx(), BTN_Y);
    confirmBtn.visible = false;
    m.addChild(rib, s, hint, confirmBtn);
    let views = [], current = ids, picked = false, busy = true, revealed = !faceDown, skipFlip = false, selected = null;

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
      // 세로: 확정 버튼 아래. 가로: 아래 줄 묶음(다시 뽑기 + 골드) 중심이 x 960
      rr.position.set(pick(540, 850), pick(1370, 925));
      goldRow = goldReadout(m, pick(540, 1240), pick(1480, 925), reroll.gold());
      rr.visible = goldRow.visible = false;
      refreshCost();
      m.addChild(rr);
    }

    const setSelected = (v) => {
      selected = v;
      views.forEach((o) => {
        const on = o === v;
        o.glow.visible = on;
        tweenTo(o, { y: on ? CARD_Y - LIFT : CARD_Y, 'scale.x': on ? SC_SEL : SC, 'scale.y': on ? SC_SEL : SC, alpha: !v || on ? 1 : 0.6 }, 160, ease.outQuad);
      });
      hint.visible = !v && !busy && !picked;
      confirmBtn.visible = !!v && !picked;
    };
    m.bg.on('pointertap', () => { if (selected && !picked && !busy) setSelected(null); });

    async function confirm() {
      if (picked || busy || !selected) return;
      const v = selected;
      picked = true;
      sfx.chime();
      confirmBtn.visible = hint.visible = false;
      if (rr) rr.visible = goldRow.visible = false;
      views.forEach((o) => { if (o !== v) tweenTo(o, { alpha: 0, y: 1100 }, 260); });
      v.glow.visible = false;
      await tweenTo(v, { x: cx(), y: CARD_Y - pick(20, 0), rotation: 0, alpha: 1, 'scale.x': SC_PICK, 'scale.y': SC_PICK }, 300, ease.outBack);
      await wait(350);
      await m.close();
      resolve(v.def.id);
    }

    const deal = async (list) => {
      busy = true; current = list; selected = null;
      confirmBtn.visible = false;
      views = list.map((id) => {
        const v = new CardView({ def: defs[id], level: 1 }, { faceUp: !faceDown });
        v.glow = addPickGlow(v);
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
        v.on('pointerover', () => revealed && !picked && v !== selected && tweenTo(v, { 'scale.x': SC_HOVER, 'scale.y': SC_HOVER }, 120));
        v.on('pointerout', () => revealed && !picked && v !== selected && tweenTo(v, { 'scale.x': SC, 'scale.y': SC }, 120));
        pressable(v, {
          onTap: () => {
            if (!revealed) { skipFlip = true; return; } // 뒤집는 중 탭: 남은 카드를 한꺼번에 공개
            if (picked || busy) return;
            if (v === selected) { confirm(); return; }
            sfx.click();
            setSelected(v);
          },
          onLong: () => {
            if (!revealed || picked || busy) return; // 뒤집히기 전에는 확대 불가
            sfx.flip();
            showInspect(layer, { def: v.def, level: 1 });
          },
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
    // 다시 뽑기: 현재 카드가 아래로 사라지고 새 카드가 다시 (뒷면이면 뒷면으로) 펼쳐진다. 선택은 초기화
    const redeal = async (next) => {
      busy = true;
      selected = null;
      hint.visible = confirmBtn.visible = false;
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
    rib.position.set(cx(), MODAL_HEAD.rib);
    const s = makeText(sub, { size: 32, fill: C.cream });
    s.position.set(cx(), MODAL_HEAD.sub);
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
    rib.position.set(cx(), MODAL_HEAD.rib);
    const s = makeText('산 카드는 손패와 카드 풀에 들어가요', { size: 30, fill: C.cream });
    const BTN_Y = pick(1590, 920);
    s.position.set(cx(), MODAL_HEAD.sub);
    const goldY = MODAL_HEAD.gold;
    const goldT = makeText('', { size: 40, bold: true, fill: C.goldLight });
    goldT.position.set(cx() + 20, goldY);
    const coin = icon('coin', 40);
    coin.position.set(cx() - 60, goldY);
    m.addChild(rib, s, goldT, coin);
    const grid = new Container();
    m.addChild(grid);
    const hint = hintPill('카드를 눌러 고르고, 길게 눌러 확대', { size: 30, fill: C.goldLight });
    hint.position.set(pick(540, cx() + 70), BTN_Y);
    const buyBtn = makeConfirmButton('구매', { width: 440, withCost: true, onTap: () => buy() });
    buyBtn.position.set(pick(540, cx() + 70), BTN_Y);
    buyBtn.visible = false;
    m.addChild(hint, buyBtn);
    const SC = pick(1.25, 1.45), SC_SEL = pick(1.35, 1.57), LIFT = 30;
    let items = [], shown = [], busy = false, sel = null;
    const baseY = (it) => it.y;
    const applyLook = (animate = true) => {
      for (const it of items) {
        const on = it === sel;
        it.glow.visible = on && !it.sold;
        const a = it.sold ? 0.25 : on ? 1 : sel ? 0.6 : (run.gold >= run.shopPrice() ? 1 : 0.55);
        const sc = it.sold ? 1.1 * SC : on ? SC_SEL : SC;
        const to = { alpha: a, y: baseY(it) - (on ? LIFT : 0), 'scale.x': sc, 'scale.y': sc };
        if (animate) tweenTo(it.v, to, 160, ease.outQuad); else { it.v.alpha = a; it.v.y = to.y; it.v.scale.set(sc); }
      }
      const live = sel && !sel.sold;
      hint.visible = !live;
      buyBtn.visible = !!live;
      if (live) { const price = run.shopPrice(); buyBtn.setPrice(price, run.gold >= price); }
    };
    const select = (it) => { sel = it; applyLook(); };
    const buy = async () => {
      if (busy || !sel || sel.sold) return;
      const it = sel;
      if (run.gold < run.shopPrice()) { sfx.click(); buyBtn.shake(); toast(layer, '골드가 부족해요', pick(1530, 1440)); return; }
      const card = run.buy(it.id);
      it.sold = true;
      sel = null;
      sfx.coin();
      it.price.text = '품절';
      onBuy?.(card, it.v);
      refresh();
      applyLook();
    };
    const refresh = () => {
      goldT.text = `${format(run.gold)}`;
      rr.setCost(run.shopRerollCost(), run.gold >= run.shopRerollCost());
      for (const it of items) {
        if (it.sold) continue;
        const price = run.shopPrice();
        it.price.text = `${price}`;
      }
      applyLook();
    };
    const stock = (ids) => {
      shown = ids;
      grid.removeChildren().forEach((c) => c.destroy({ children: true }));
      items = [];
      ids.forEach((id, k) => {
        const v = new CardView({ def: run.defs[id], level: 1 });
        const x = pick(300 + (k % 2) * 480, cx() + (k - 1.5) * 400), y = pick(780 + Math.floor(k / 2) * 480, 500);
        v.position.set(x, y);
        v.scale.set(SC);
        const glow = addPickGlow(v);
        const tag = new Container();
        tag.position.set(x, y + pick(205, 238));
        tag.addChild(darkPlate(150, 56, 28, 0.95));
        const ci = icon('coin', 30); ci.x = -36;
        const price = makeText('', { size: 32, bold: true, fill: C.goldLight }); price.x = 14;
        tag.addChild(ci, price);
        const it = { id, v, price, sold: false, tag, glow, y };
        items.push(it);
        pressable(v, {
          onTap: () => {
            if (busy || it.sold) return; // 품절: 조용히 무시
            if (sel === it) { buy(); return; }
            sfx.click();
            select(it);
          },
          onLong: () => {
            if (busy) return;
            sfx.flip();
            showInspect(layer, { def: run.defs[id], level: 1 });
          },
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
        sel = null;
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
    rr.position.set(pick(335, cx() - 440), pick(1730, 920));
    m.addChild(rr);
    const leave = makeButton('떠나기', { width: 380, height: 104, onTap: async () => { if (busy) return; await m.close(); resolve(); } });
    leave.position.set(pick(815, cx() + 510), pick(1730, 920));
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
  const s = sub ? hintPill(sub, { size: 36 }) : new Container();
  s.position.set(cx(), pick(1290, 1010));
  m.addChild(dial, t, s);
  await tween(300, (_t, e) => dial.scale.set(0.8 + 0.2 * e), ease.outBack);
  await dial.animateTo(day, 900, onTick);
  sfx.chime();
  await wait(700);
  await m.close();
}

export { CW, CH };
