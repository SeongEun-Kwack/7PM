// 도움말 모달: 5쪽 (카드 읽는 법 / 하루의 흐름 / 보드 & Match / 전투 & 하트 / 키워드 사전)
// 바깥을 눌러도 닫히지 않음. 좌우 스와이프 · 이전/다음/닫기 버튼 · 쪽 점. 아래 게임 입력은 모달 배경이 막는다.
import { Container, Graphics } from 'pixi.js';
import { sfx } from '../core/sfx.js';
import { storage } from '../core/storage.js';
import { KEYWORDS } from '../data/keywords.js';
import { FINAL_DAY } from '../logic/run.js';
import { C } from './theme.js';
import { makeText, makePanel, makeButton, makeCloseX, makeRibbon, icon } from './ui.js';
import { CardView, CH, MEDALS } from './CardView.js';
import { modal } from './overlays.js';
import { tween, ease } from './tween.js';
import { STAGE, pick } from './layout.js';

// ---- 한 번만 보여주는 플래그 (storage) -----------------------

/** 처음 호출하면 true 를 돌려주고 기록한다. 이후엔 false. */
export function once(key) {
  if (storage.get(`spm.${key}`)) return false;
  storage.set(`spm.${key}`, '1');
  return true;
}

const HIDE_KEY = 'spm.tutorialHide';
/** "다시 보지 않기" 상태 (storage) */
export function tutorialHidden() { return storage.get(HIDE_KEY) === '1'; }
function setTutorialHidden(on) { if (on) storage.set(HIDE_KEY, '1'); else storage.remove(HIDE_KEY); }

const PAGE_TITLES = ['카드 읽는 법', '하루의 흐름', '보드 & 레벨업', '전투 & 하트', '키워드 사전'];
// 패널 중심/크기 (세로 980x1560 / 가로 1700x960 — 가로는 오버레이를 축소하지 않고 스테이지 좌표로 직접 배치)
// (initLayout 이후에 정해지므로 showTutorial 안에서 계산)
const NAME = { unit: '유닛', building: '건물', spell: '주문' };

// ---- 작은 그리기 도우미 ---------------------------------------------------------

const T = (s, o = {}) => makeText(s, { fill: C.ink, ...o });
const TL = (s, x, y, o = {}) => { const t = T(s, { anchor: [0, 0], align: 'left', ...o }); t.position.set(x, y); return t; };

function place(parent, obj, x, y, s = 1) { obj.position.set(x, y); obj.scale.set(s); parent.addChild(obj); return obj; }

/** 선 + 끝 점 */
function line(g, x1, y1, x2, y2, color = C.wine) {
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color, width: 3 });
  g.circle(x1, y1, 7).fill({ color }).stroke({ color: C.ivory, width: 2 });
}

/** 화살표 (끝에 삼각형) */
function arrow(g, x1, y1, x2, y2, color = C.goldDark, w = 5) {
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color, width: w });
  const a = Math.atan2(y2 - y1, x2 - x1), h = 16;
  g.poly([x2, y2, x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5), x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5)]).fill({ color });
}

function chip(label, w, h, color, size = 28, textColor = C.ivory) {
  const c = new Container();
  c.addChild(new Graphics().roundRect(-w / 2, -h / 2, w, h, h / 2).fill({ color }).stroke({ color: C.goldDark, width: 2 }));
  c.addChild(makeText(label, { size, bold: true, fill: textColor }));
  return c;
}

function slotBox(g, x, y, w, h, fill = C.cream, alpha = 0.55, stroke = C.gold) {
  g.roundRect(x - w / 2, y - h / 2, w, h, 14).fill({ color: fill, alpha }).stroke({ color: stroke, width: 3 });
}

/** 가로 배치용: 세로 좌표로 그린 묶음을 (x, y) 에서 s 배로 옮겨 놓는 컨테이너. 세로에서는 호출하지 않는다 */
function sub(parent, x, y, s = 1) { const c = new Container(); c.position.set(x, y); c.scale.set(s); parent.addChild(c); return c; }

const sampleUnit = (defs, prefer) => defs.find(prefer) ?? defs.find((d) => d.type === 'unit');

// ---- 1쪽: 카드 읽는 법 ----------------------------------------------------------

function page1(pg, { cards }) {
  const units = cards.filter((d) => d.type === 'unit');
  const def = sampleUnit(units, (d) => d.kw?.guard && Object.keys(d.kw).length >= 1);
  const s = def.stats;
  const stats = { hp: s.hp * 8, atk: s.atk * 8, loyalty: s.loyalty, speed: s.speed * 2, kw: def.kw };
  const sc = pick(1.5, 2), cx = pick(540, 600), cy = pick(610, 500), R_BADGE = 21 * sc;
  const LB = pick({ exL: 372, lxL: 366, exR: 708, lxR: 714, wrap: 250, ns: 30, ds: 24, lh: 32, dy: 38 },
    { exL: 386, lxL: 380, exR: 814, lxR: 820, wrap: 230, ns: 32, ds: 26, lh: 34, dy: 40 });
  const card = new CardView({ def, level: 4, stats });
  place(pg, card, cx, cy, sc);
  const g = new Graphics();
  pg.addChild(g);
  const med = (k) => ({ x: cx + MEDALS[k].x * sc, y: cy + MEDALS[k].y * sc });

  // 라벨: side 'L' 은 오른쪽 정렬(x 가 오른쪽 끝), 'R' 은 왼쪽 정렬
  const label = (side, bx, by, ly, name, desc, color) => {
    const ex = side === 'L' ? LB.exL : LB.exR, lx = side === 'L' ? LB.lxL : LB.lxR;
    const al = side === 'L' ? 'right' : 'left', an = side === 'L' ? [1, 0] : [0, 0];
    const sx = bx + (side === 'L' ? -1 : 1) * (R_BADGE + 6);
    line(g, sx, by, ex, ly + 18, color);
    const n = T(name, { size: LB.ns, bold: true, fill: color, anchor: an, align: al });
    n.position.set(lx, ly);
    const d = T(desc, { size: LB.ds, anchor: an, align: al, wrap: LB.wrap, lineHeight: LB.lh });
    d.position.set(lx, ly + LB.dy);
    pg.addChild(n, d);
  };
  const lo = med('loyalty'), sp = med('speed'), at = med('atk'), hp = med('hp');
  label('L', lo.x, lo.y, lo.y - 18, '충성도 LOY', '0이 되면 변절', C.loyInk);
  label('R', sp.x, sp.y, sp.y - 18, '속도 SPD', '높을수록 먼저 행동. 5마다 공격 +1회 (최대 7회). ×N 표시', C.spdInk);
  label('L', at.x, at.y, at.y - 18, '공격 ATK', '1회 공격의 피해량', C.atkInk);
  label('R', hp.x, hp.y, hp.y - 18, '체력 HP', '0이 되면 쓰러진다', C.hpInk);
  // 키워드 줄 (카드 하단 문구)
  label('L', cx - 62 + R_BADGE + 6, cy + 76 * sc + 12, cy + pick(26, 26), '키워드', '특수 능력 (수호 등)', C.wine);
  // ★ (위)와 Lv (아래)
  const star = T('★ 별, 3레벨마다 1개, 스탯 2배', { size: 28, bold: true, fill: C.goldDark });
  const starY = pick(342, 175), lvY = pick(876, 830);
  star.position.set(cx, starY);
  line(g, cx, cy - 114 * sc + 4, cx, starY + 24, C.goldDark);
  const lv = T('Lv 레벨, 같은 카드를 겹치면 +1', { size: 28, bold: true, fill: C.wine });
  lv.position.set(cx, lvY);
  line(g, cx, cy + (CH / 2 - 16) * sc + 8, cx, lvY - 16, C.wine);
  pg.addChild(star, lv);

  // 카드 타입 3종
  const head = T('카드 종류', { size: 34, bold: true, fill: C.wine });
  head.position.set(pick(540, 1430), pick(945, 180));
  pg.addChild(head);
  if (STAGE.landscape) g.moveTo(1050, 165).lineTo(1050, 865).stroke({ color: C.gold, width: 2, alpha: 0.8 });
  const princess = def.princess;
  const kinds = [
    ['unit', '전열, 후열에 배치. 4스탯으로 싸워요'],
    ['building', '후열 전용. 인접 전열 강화'],
    ['spell', '내면 즉시 발동. 보드에는 안 남아요'],
  ];
  kinds.forEach(([type, desc], k) => {
    const d = cards.find((c) => c.type === type && c.princess === princess) ?? cards.find((c) => c.type === type);
    if (STAGE.landscape) { // 가로: 카드 왼쪽, 이름·설명 오른쪽의 세 줄
      const y = 345 + k * 215;
      place(pg, new CardView({ def: d, level: 1 }), 1190, y, 0.72);
      pg.addChild(TL(NAME[type], 1300, y - 62, { size: 36, bold: true, fill: C.wine }));
      pg.addChild(TL(desc, 1300, y - 10, { size: 29, wrap: 450, lineHeight: 38 }));
      return;
    }
    const x = 230 + k * 310;
    place(pg, new CardView({ def: d, level: 1 }), x, 1105, 0.72);
    const n = T(NAME[type], { size: 32, bold: true, fill: C.wine });
    n.position.set(x, 1245);
    const t = T(desc, { size: 25, wrap: 270, lineHeight: 33 });
    t.anchor.set(0.5, 0); t.position.set(x, 1278);
    pg.addChild(n, t);
  });
}

// ---- 2쪽: 하루의 흐름 -----------------------------------------------------------

function page2(pg) {
  const steps = [
    ['clock', '하루 시작', '골드 수입, 카드 2장 드로우. 남긴 1장도 이어져요'],
    ['ribbon', '도전장', '경쟁 공주가 도전해요. 적 보드가 공개돼요'],
    ['coin', '준비', '카드를 내거나 버려서 손패를 1장만 남겨요.\n버리면 골드 +1'],
    ['sword', '전투', '손패가 1장이 되면 자동으로 시작해요.\n이기면 보상이 있어요'],
    ['star', '운명의 카드', '3장 중 1장을 골라요. 바로 손패에 들어와요'],
  ];
  const g = new Graphics();
  pg.addChild(g);
  if (STAGE.landscape) { page2L(pg, g, steps); return; }
  const y0 = 350, dy = 190;
  steps.forEach(([ic, name, desc], k) => {
    const y = y0 + k * dy;
    if (k < steps.length - 1) arrow(g, 170, y + 50, 170, y + dy - 52, C.goldDark);
    g.circle(170, y, 46).fill({ color: C.wine }).stroke({ color: C.gold, width: 4 });
    g.circle(170, y, 38).stroke({ color: C.goldLight, width: 1.5, alpha: 0.8 });
    place(pg, icon(ic, 46), 170, y - 2);
    const num = chip(`${k + 1}`, 40, 40, C.goldDark, 24);
    num.position.set(136, y - 40);
    pg.addChild(num);
    pg.addChild(TL(name, 250, y - 44, { size: 38, bold: true, fill: C.wine }));
    pg.addChild(TL(desc, 250, y + 4, { size: 29, wrap: 700, lineHeight: 38 }));
  });
  const rib = makeRibbon(`${FINAL_DAY}일차 자정, 대관식`, { width: 620, height: 84, size: 40, color: 0x1b1f4a });
  place(pg, rib, 540, 1305);
  const d = T('자정의 여왕을 이기면 왕관은 당신 것.\n하트 7개가 모두 깨지거나 여왕에게 지면 끝나요', { size: 28, wrap: 780, lineHeight: 38 });
  d.position.set(540, 1400);
  pg.addChild(d);
}

/** 가로: 5단계를 한 줄로 */
function page2L(pg, g, steps) {
  const x0 = 310, dx = 325, y = 275;
  steps.forEach(([ic, name, desc], k) => {
    const x = x0 + k * dx;
    if (k < steps.length - 1) arrow(g, x + 56, y, x + dx - 58, y, C.goldDark);
    g.circle(x, y, 52).fill({ color: C.wine }).stroke({ color: C.gold, width: 4 });
    g.circle(x, y, 43).stroke({ color: C.goldLight, width: 1.5, alpha: 0.8 });
    place(pg, icon(ic, 52), x, y - 2);
    const num = chip(`${k + 1}`, 40, 40, C.goldDark, 24);
    num.position.set(x - 38, y - 44);
    pg.addChild(num);
    const n = T(name, { size: 38, bold: true, fill: C.wine }); n.position.set(x, y + 90);
    const d = T(desc, { size: 29, wrap: 290, lineHeight: 39 }); d.anchor.set(0.5, 0); d.position.set(x, y + 128);
    pg.addChild(n, d);
  });
  g.moveTo(180, 595).lineTo(1740, 595).stroke({ color: C.gold, width: 2, alpha: 0.8 });
  place(pg, makeRibbon(`${FINAL_DAY}일차 자정, 대관식`, { width: 700, height: 90, size: 44, color: 0x1b1f4a }), 960, 675);
  const d = T('자정의 여왕을 이기면 왕관은 당신 것.\n하트 7개가 모두 깨지거나 여왕에게 지면 끝나요', { size: 32, wrap: 1200, lineHeight: 44 });
  d.position.set(960, 790);
  pg.addChild(d);
}

// ---- 3쪽: 보드 & Match ----------------------------------------------------------

function page3(root, { cards }) {
  const L = STAGE.landscape;
  // 가로: 보드 그림은 왼쪽 열(1.15배), Match 는 오른쪽 열. 둘 다 세로 좌표계 그대로 그려 컨테이너로 옮긴다
  const pg = L ? sub(root, 190 - 118 * 1.15, 265 - 333 * 1.15, 1.15) : root;
  const g = new Graphics();
  pg.addChild(g);
  const fx = [318, 466, 614, 762], bx = [392, 540, 688], fy = 385, by = 530, w = 130, h = 104;
  // 건물(후열 가운데)이 강화하는 전열 2칸
  for (const i of [1, 2]) slotBox(g, fx[i], fy, w, h, C.goldLight, 0.9, C.gold);
  for (const x of fx) if (![466, 614].includes(x)) slotBox(g, x, fy, w, h);
  for (const x of bx) slotBox(g, x, by, w, h, 0xd9c9ee, 0.6);
  slotBox(g, 540, by, w, h, C.wine, 0.95, C.goldLight);
  arrow(g, 520, by - h / 2 - 2, 482, fy + h / 2 + 8, C.wine, 4);
  arrow(g, 560, by - h / 2 - 2, 598, fy + h / 2 + 8, C.wine, 4);
  pg.addChild(TL('전열', 118, fy - 18, { size: 32, bold: true, fill: C.wine }));
  pg.addChild(TL('후열', 118, by - 18, { size: 32, bold: true, fill: C.wine }));
  pg.addChild(TL('4칸', 118, fy + 20, { size: 26 }), TL('3칸', 118, by + 20, { size: 26 }));
  const bt = T('건물', { size: 32, bold: true, fill: C.goldLight }); bt.position.set(540, by);
  const up = T('+버프', { size: 26, bold: true, fill: C.wine });
  up.position.set(540, fy);
  const up2 = T('+버프', { size: 26, bold: true, fill: C.wine });
  up2.position.set(466, fy); up.x = 614;
  pg.addChild(bt, up, up2);
  const note = T('건물은 인접한 전열 2칸을 강화해요.\n후열은 원거리만 공격해요.\n나머지는 전열이 비면 전진해요', { size: 27, wrap: pick(800, 720), lineHeight: 38 });
  note.position.set(540, 665);
  pg.addChild(note);

  // Match
  const mg = L ? sub(root, 910, -620) : root; // 가로: 오른쪽 열 (세로 y 770..1440 → 150..820)
  { const pg = mg;
  if (L) root.addChild(new Graphics().moveTo(1050, 165).lineTo(1050, 865).stroke({ color: C.gold, width: 2, alpha: 0.8 }));
  const sep = new Graphics().moveTo(130, 750).lineTo(950, 750).stroke({ color: C.gold, width: 2, alpha: 0.8 });
  if (!L) pg.addChild(sep);
  const head = T('같은 카드를 겹치면 레벨업', { size: 36, bold: true, fill: C.wine });
  head.position.set(540, 800);
  pg.addChild(head);
  const def = cards.find((d) => d.type === 'unit' && d.princess === 'honor') ?? cards.find((d) => d.type === 'unit');
  const mini = (x, y, lv, faceUp = true, d = def) => place(pg, new CardView({ def: d, level: lv }, { faceUp }), x, y, 0.58);
  const sg = new Graphics();
  pg.addChild(sg);
  const y1 = 965;
  mini(270, y1, 1); mini(430, y1, 1); mini(710, y1, 2);
  const plus = T('+', { size: 56, bold: true, fill: C.goldDark }); plus.position.set(350, y1);
  const eq = T('=', { size: 56, bold: true, fill: C.goldDark }); eq.position.set(570, y1);
  pg.addChild(plus, eq);
  for (const [x, t] of [[270, 'Lv 1'], [430, 'Lv 1'], [710, 'Lv 2']]) {
    const l = T(t, { size: 26, bold: true, fill: C.wine }); l.position.set(x, y1 + 104); pg.addChild(l);
  }
  const y2 = 1210;
  mini(260, y2, 3);
  arrow(sg, 350, y2, 450, y2, C.goldDark, 6);
  const gift = (x) => { const v = mini(x, y2, 1, false); v.scale.set(0.5); };
  gift(550); gift(650); gift(750);
  const gl = T('선물 카드 3택 1', { size: 26, bold: true, fill: C.wine }); gl.position.set(650, y2 + 104);
  const l3 = T('Lv 3 → ★ 진화', { size: 26, bold: true, fill: C.wine }); l3.position.set(260, y2 + 104);
  pg.addChild(gl, l3);
  const foot = T('3레벨마다 ★ 진화 + 선물 카드\n스탯 = 기본 × 레벨 × 2^★ (속도는 × 2^★만)', { size: 27, wrap: pick(800, 640) });
  foot.position.set(540, 1405);
  pg.addChild(foot);
  }
}

// ---- 4쪽: 전투 & 하트 -----------------------------------------------------------

function page4(root) {
  const L = STAGE.landscape;
  let pg = L ? sub(root, 60, -120) : root; // 가로: 왼쪽 열에 세로 좌표 그대로 (전투 도식·규칙·하트)
  const g = new Graphics();
  pg.addChild(g);
  const xs = [315, 465, 615, 765], ey = 335, my = 505, w = 124, h = 92;
  xs.forEach((x, k) => {
    slotBox(g, x, ey, w, h, 0xe4b8c0, 0.8, C.enemy);
    slotBox(g, x, my, w, h, 0xcfc2ee, 0.8, 0x5a4ab0);
    place(pg, icon('sword', 44), x, ey);
    place(pg, icon('sword', 44), x, my);
    g.moveTo(x, ey + h / 2 + 4).lineTo(x, my - h / 2 - 4).stroke({ color: C.goldDark, width: 4 });
    const a = (yy, dir) => g.poly([x, yy, x - 11, yy - dir * 16, x + 11, yy - dir * 16]).fill({ color: C.goldDark });
    a(ey + h / 2 + 4, -1); a(my - h / 2 - 4, 1);
  });
  pg.addChild(TL('적', 130, ey - 18, { size: 34, bold: true, fill: C.enemy }), TL('아군', 118, my - 18, { size: 34, bold: true, fill: 0x5a4ab0 }));
  const guard = chip('수호', 80, 38, C.goldDark, 24);
  guard.position.set(465, ey - h / 2 - 2);
  pg.addChild(guard);
  const bullets = [
    '전투: 마주 보는 레인끼리 싸워요. 수호가 먼저 맞아요',
    '변절: 충성도가 0이 되면 상대 편으로 넘어가요',
    '패배: 살아남은 적 수만큼 하트가 깨져요 (최소 1)',
  ];
  bullets.forEach((b, k) => {
    const [h1, rest] = b.split(': ');
    pg.addChild(TL(h1, 120, 598 + k * 74, { size: 29, bold: true, fill: C.wine }));
    pg.addChild(TL(rest, 120 + h1.length * 30 + 22, 598 + k * 74, { size: 29, wrap: 830 - h1.length * 30, lineHeight: 36 }));
  });
  // 하트 7개 중 3개 깨짐
  const hg = new Graphics();
  pg.addChild(hg);
  for (let k = 0; k < 7; k++) {
    const hh = icon('heart', 56, k < 4 ? C.hp : 0x9a8f86);
    hh.alpha = k < 4 ? 1 : 0.5;
    place(pg, hh, 330 + k * 70, 855);
  }
  const lost = T('-3', { size: 44, bold: true, fill: C.enemy });
  lost.position.set(850, 855);
  const ex = T('적 3명 생존 → 하트 3개', { size: 24, fill: C.ink });
  ex.position.set(540, 920);
  pg.addChild(lost, ex);

  const sep = new Graphics().moveTo(130, 965).lineTo(950, 965).stroke({ color: C.gold, width: 2, alpha: 0.8 });
  if (L) { // 가로: 조작 설명은 오른쪽 열
    root.addChild(new Graphics().moveTo(1050, 165).lineTo(1050, 865).stroke({ color: C.gold, width: 2, alpha: 0.8 }));
    pg = sub(root, 990, -818);
  } else pg.addChild(sep);
  pg.addChild(Object.assign(T('조작', { size: 36, bold: true, fill: C.wine }), { x: pick(540, 450), y: 1008 }));
  const ctr = [
    ['끌기', '카드를 슬롯이나 버리기 존에 끌어 놓아요'],
    ['탭', '카드를 누른 뒤 슬롯이나 버리기 존을 눌러요'],
    ['길게', '길게 누르면 카드가 커지고 설명이 나와요'],
    ['배속', '전투 중 ×1 / ×2 / ×4 전환. 건너뛰기도 돼요'],
  ];
  ctr.forEach(([k, d], i) => {
    const y = 1085 + i * pick(96, 150);
    place(pg, chip(k, 130, 60, C.wine, 30, C.goldLight), 200, y);
    pg.addChild(TL(d, 290, y - 22, { size: pick(28, 30), wrap: pick(660, 430), lineHeight: pick(36, 39) }));
  });
}

// ---- 5쪽: 키워드 사전 (세로 스크롤) ---------------------------------------------

function page5(pg) {
  const VIEW = pick({ x: 100, y: 285, w: 880, h: 1150 }, { x: 150, y: 150, w: 1620, h: 690 });
  const list = new Container();
  const content = new Container();
  list.addChild(content);
  const mask = new Graphics().rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h).fill({ color: 0xffffff });
  pg.addChild(list, mask);
  list.mask = mask;
  let y = VIEW.y + 6;
  const g = new Graphics();
  content.addChild(g);
  const cols = pick(1, 2), colW = VIEW.w / cols; // 가로: 2열 (앞 절반 / 뒤 절반)
  const kws = Object.values(KEYWORDS);
  const ds = kws.map((K) => T(K.desc, { size: 30, anchor: [0, 0], align: 'left', wrap: colW - pick(320, 290), lineHeight: 40 }));
  const hs = ds.map((d) => Math.max(d.height, 56) + pick(28, 18));
  let half = kws.length; // 2열이면 두 열 높이가 가장 비슷해지는 분할 지점
  if (cols > 1) {
    let best = Infinity, acc = 0;
    const sum = hs.reduce((a, b) => a + b, 0);
    hs.forEach((h, i) => { acc += h; const m = Math.max(acc, sum - acc); if (m < best) { best = m; half = i + 1; } });
  }
  let ox = 0, yEnd = y;
  kws.forEach((K, i) => {
    if (cols > 1 && i === half) { ox = colW; yEnd = Math.max(yEnd, y); y = VIEW.y + 6; }
    const name = K.ko + (K.val ? ' X' : '');
    const d = ds[i], h = hs[i];
    place(content, chip(name, 230, 56, C.wine, 30, C.goldLight), VIEW.x + ox + 135, y + pick(14, 9) + 28);
    d.position.set(VIEW.x + ox + pick(270, 260), y + pick(12, 7));
    content.addChild(d);
    g.moveTo(VIEW.x + ox + 10, y + h - 4).lineTo(VIEW.x + ox + colW - 10, y + h - 4).stroke({ color: C.gold, width: 1.5, alpha: 0.5 });
    y += h;
  });
  y = Math.max(y, yEnd);
  const total = y - VIEW.y + 6;
  const max = Math.max(0, total - VIEW.h);
  const bar = new Graphics();
  pg.addChild(bar);
  let off = 0;
  const scrollBy = (dy) => {
    off = Math.max(0, Math.min(max, off + dy));
    content.y = -off;
    const bh = Math.max(80, (VIEW.h * VIEW.h) / total), by = VIEW.y + (max ? (off / max) * (VIEW.h - bh) : 0);
    bar.clear().roundRect(VIEW.x + VIEW.w + 4, by, 8, bh, 4).fill({ color: C.goldDark, alpha: 0.8 });
  };
  scrollBy(0);
  const hint = T(pick('위아래로 밀어 보세요, ', '') + '카드를 길게 눌러도 볼 수 있어요', { size: 24, fill: C.goldDark });
  hint.position.set(pick(540, 960), VIEW.y + VIEW.h + pick(30, 24));
  pg.addChild(hint);
  return { scrollBy };
}

const PAGES = [page1, page2, page3, page4, page5];

// ---- 모달 ---------------------------------------------------------------------

/**
 * 도움말 모달. 닫히면 resolve.
 * @param {Container} layer 오버레이 레이어
 * @param {{startPage?:number, cards:any[]}} o cards: 카드 정의 배열(샘플 카드 표시용)
 */
export function showTutorial(layer, { startPage = 0, cards, auto = false } = {}) {
  const PX = pick(540, 960), PY = pick(950, 540), PW = pick(980, 1700), PH = pick(1560, 960);
  const NAV_Y = pick(1640, 940), DOT_Y = pick(1535, 940);
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.88, backClose: () => { if (closing) return; closing = true; m.close().then(resolve); } });
    m.label = 'tutorial';
    m.eventMode = 'static';
    const panel = makePanel(PW, PH);
    panel.position.set(PX, PY);
    const frame = new Graphics().roundRect(PX - PW / 2 + 34, PY - PH / 2 + 34, PW - 68, PH - 68, 24).stroke({ color: C.gold, width: 2.5, alpha: 0.85 });
    const rib = makeRibbon('', { width: 600, height: 84, size: 44 });
    rib.position.set(PX, PY - PH / 2 + 12);
    m.addChild(panel, frame);
    const pageLayer = new Container();
    m.addChild(pageLayer, rib);

    let page = Math.max(0, Math.min(PAGES.length - 1, startPage)), cur = null, busy = false, closing = false;

    const pager = new Container();
    const dotG = [];
    PAGES.forEach((_, k) => {
      const d = new Graphics();
      d.position.set(pick(PX + 200, 1620) + (k - (PAGES.length - 1) / 2) * 52, DOT_Y);
      d.eventMode = 'static'; d.cursor = 'pointer';
      d.hitArea = { contains: (x, y) => Math.abs(x) < 28 && Math.abs(y) < 28 };
      d.on('pointertap', () => go(k));
      pager.addChild(d);
      dotG.push(d);
    });
    m.addChild(pager);

    const BH = pick(110, 80);
    const doClose = () => { if (closing) return; closing = true; m.close().then(resolve); };
    const prev = makeButton('이전', { width: 270, height: BH, size: 40, variant: 'secondary', onTap: () => go(page - 1) });
    const next = makeButton('다음', { width: 270, height: BH, size: 40, onTap: () => { if (page >= PAGES.length - 1) doClose(); else go(page + 1); } });
    prev.position.set(PX - 160, NAV_Y); next.position.set(PX + 160, NAV_Y);
    const closeX = makeCloseX(doClose);
    closeX.position.set(PX + PW / 2 - 78, PY - PH / 2 + 78);
    m.addChild(prev, next, closeX);

    // 다시 보지 않기 체크박스 (터치 영역 가로 360 × 세로 90)
    const chk = new Container();
    const box = new Graphics(), mark = new Graphics();
    box.roundRect(-30, -30, 60, 60, 12).fill({ color: C.ivory }).stroke({ color: C.goldDark, width: 4 });
    mark.moveTo(-15, 0).lineTo(-4, 13).lineTo(17, -15).stroke({ color: C.wine, width: 8, cap: 'round', join: 'round' });
    const lab = makeText('다시 보지 않기', { size: 32, bold: true, fill: C.ink });
    box.position.set(-110, 0); mark.position.set(-110, 0); lab.position.set(30, 0);
    chk.addChild(box, mark, lab);
    chk.position.set(pick(PX - 250, 370), DOT_Y);
    chk.eventMode = 'static'; chk.cursor = 'pointer';
    chk.hitArea = { contains: (x, y) => Math.abs(x) < 170 && Math.abs(y) < 45 };
    const sync = () => { mark.visible = tutorialHidden(); };
    chk.on('pointertap', () => { setTutorialHidden(!tutorialHidden()); sfx.tick(); sync(); });
    sync();
    m.addChild(chk);

    function build() {
      cur?.root.destroy({ children: true });
      const root = new Container();
      pageLayer.addChild(root);
      const api = PAGES[page](root, { cards }) ?? {};
      cur = { root, ...api };
      rib.label.text = `${page + 1}/${PAGES.length}  ${PAGE_TITLES[page]}`;
      dotG.forEach((d, k) => {
        d.clear().circle(0, 0, k === page ? 13 : 9).fill({ color: k === page ? C.wine : C.cream }).stroke({ color: C.goldDark, width: 2 });
      });
      prev.setEnabled(page > 0);
      next.setLabel(page < PAGES.length - 1 ? '다음' : '시작');
      return root;
    }

    async function go(k) {
      if (busy || k < 0 || k >= PAGES.length || k === page) return;
      busy = true;
      sfx.flip();
      const dir = k > page ? 1 : -1;
      const old = cur.root;
      await tween(120, (_t, e) => { old.alpha = 1 - e; old.x = -30 * dir * e; });
      page = k;
      const root = build();
      await tween(180, (_t, e) => { root.alpha = e; root.x = 30 * dir * (1 - e); }, ease.outCubic);
      busy = false;
    }

    build();

    // 스와이프 (좌우) / 세로 스크롤 (키워드 사전)
    let st = null;
    m.on('pointerdown', (e) => { const p = m.toLocal(e.global); st = { x: p.x, y: p.y, lx: p.x, ly: p.y }; });
    m.on('globalpointermove', (e) => {
      if (!st) return;
      const p = m.toLocal(e.global);
      cur?.scrollBy?.(st.ly - p.y);
      st.lx = p.x; st.ly = p.y;
    });
    const up = (e) => {
      if (!st) return;
      const p = m.toLocal(e.global), dx = p.x - st.x, dy = p.y - st.y;
      st = null;
      if (Math.abs(dx) > 130 && Math.abs(dx) > Math.abs(dy) * 2) go(page + (dx < 0 ? 1 : -1));
    };
    m.on('pointerup', up); m.on('pointerupoutside', up);
    m.on('wheel', (e) => cur?.scrollBy?.(e.deltaY));
  });
}
