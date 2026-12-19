// 타이틀: 시계 문자판 위 7공주 중 한 명을 고른다 (엄지 영역 하단에 선택 버튼)
import { Container, Graphics, Sprite } from 'pixi.js';
import { PRINCESSES } from '../data/princesses.js';
import { FINAL_DAY } from '../logic/run.js';
import { getTexture, getEmblem, cardsReady } from '../assets/AssetLoader.js';
import { kwLabel } from '../data/keywords.js';
import { sfx } from '../core/sfx.js';
import { storage } from '../core/storage.js';
import { C } from '../view/theme.js';
import { makeText, makeButton, makePanel, makeRibbon, makeCameo, fitText, shadeNum, drawIcon } from '../view/ui.js';
import { ClockDial, dayAngle } from '../view/ClockDial.js';
import { CardView } from '../view/CardView.js';
import { tween, tweenTo, ease } from '../view/tween.js';
import { showTutorial } from '../view/Tutorial.js';
import { openSettings } from '../view/Settings.js';
import { STAGE, pick, coverBg, onView } from '../view/layout.js';

// 배치 표: 세로는 기존 리터럴 그대로, 가로는 좌(제목·시계) / 우(공주 정보·보석·시작) 2단
const L = () => pick({
  titleX: 540, t1: 150, t2: 250, t3: 318,
  dialX: 540, dialY: 580, dialR: 196,
  infoX: 540, infoY: 1124,
  gemX0: 120, gemDx: 140, gemY: 1540, gemYOn: 1528,
  startX: 540, startY: 1720,
  bestX: 540, bestY: 1850,
  helpX: 820, helpY: 70, gearX: 960, gearY: 70, // HUD 와 같은 순서: ?, ⚙ (버튼 120, 간격 140)
}, {
  titleX: 400, t1: 150, t2: 245, t3: 310,
  dialX: 400, dialY: 650, dialR: 235,
  infoX: 1300, infoY: 445,
  gemX0: 880, gemDx: 140, gemY: 822, gemYOn: 810,
  startX: 1300, startY: 965,
  bestX: 400, bestY: 1020,
  helpX: 70, helpY: 70, gearX: 210, gearY: 70, // 가로: 창 우상단 외곽 앵커 (onView 로 따라간다)
});

export class TitleScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
    this.index = 0;
  }

  enter() {
    const c = this.container;
    const l = this.L = L();
    const bg = new Sprite(getTexture('ui:bg'));
    if (STAGE.landscape) coverBg(bg);
    c.addChild(bg);
    const t1 = makeText('7 Princess', { size: 116, title: true, bold: true, italic: true, fill: C.goldLight, stroke: 0x2a0e1c, strokeWidth: 6, shadow: true });
    t1.position.set(l.titleX, l.t1);
    const t2 = makeText('MATCH', { size: 80, title: true, bold: true, fill: C.gold, spacing: 18, stroke: 0x2a0e1c, strokeWidth: 5 });
    t2.position.set(l.titleX, l.t2);
    const t3 = makeText(`세븐 프린세스 매치, 운명의 ${FINAL_DAY}일`, { size: 32, fill: C.cream });
    t3.position.set(l.titleX, l.t3);
    c.addChild(t1, t2, t3);

    // 시계: 바늘이 고른 공주의 보석을 가리킨다
    this.dial = new ClockDial(l.dialR);
    this.dial.position.set(l.dialX, l.dialY);
    c.addChild(this.dial);

    // 정보 패널
    this.info = new Container();
    this.info.position.set(l.infoX, l.infoY);
    c.addChild(this.info);

    // 공주 선택 보석 7개
    this.gems = PRINCESSES.map((p, k) => {
      const g = new Container();
      g.position.set(l.gemX0 + k * l.gemDx, l.gemY);
      const ring = new Graphics();
      const em = new Sprite(getEmblem(p));
      em.anchor.set(0.5); em.scale.set(0.5); em.tint = shadeNum(p.color, -0.55);
      g.addChild(ring, em);
      g.ring = ring;
      g.eventMode = 'static'; g.cursor = 'pointer';
      g.hitArea = { contains: (x, y) => x * x + y * y < 66 * 66 };
      g.on('pointertap', () => this.select(k));
      c.addChild(g);
      return g;
    });

    this.startBtn = makeButton('운명 시작', { width: 560, height: 128, size: 46, onTap: () => this.start() });
    this.startBtn.position.set(l.startX, l.startY);
    c.addChild(this.startBtn);

    const rec = storage.getJSON('7pm.best14', {});
    const best = makeText(rec.bestDay ? `최고 기록 ${rec.bestDay}일차, 대관식 ${rec.victories ?? 0}회` : '시곗바늘이 자정을 가리키면, 왕관의 주인이 정해진다', { size: 24, fill: C.cream });
    best.alpha = 0.8;
    best.position.set(l.bestX, l.bestY);
    c.addChild(best);
    this.bestText = best;
    // 도움말 (같은 모달)
    const help = makeButton('?', { width: 120, height: 120, size: 60, onTap: () => this.openHelp() });
    help.position.set(l.helpX, l.helpY);
    c.addChild(help);
    // 설정 ⚙ (? 오른쪽)
    const gear = makeButton('', { width: 120, height: 120, size: 36, onTap: () => this.openSettings() });
    gear.children[0].addChild(drawIcon(new Graphics(), 'gear', 54, C.ink));
    gear.position.set(l.gearX, l.gearY);
    c.addChild(gear);
    if (STAGE.landscape) {
      help.scale.set(100 / 120); gear.scale.set(100 / 120);
      onView((v) => {
        if (gear.destroyed) return;
        gear.position.set(v.x + v.w - 24 - 50, v.y + 24 + 50);
        help.position.set(gear.x - 120, gear.y);
      });
    }
    this.overlay = new Container();
    c.addChild(this.overlay);
    this.select(0, true);
  }

  /** 도움말 모달 (닫힐 때까지 중복으로 열지 않음) */
  async openHelp() {
    if (this.helpOpen) return;
    this.helpOpen = true;
    try {
      await cardsReady(); // 도움말 카드 미리보기는 전체 카드 로드 후
      await showTutorial(this.overlay, { cards: this.mgr.data.cards });
    } catch (e) { console.error('[help]', e); } finally { this.helpOpen = false; }
  }

  /** 설정 모달. 닫힌 뒤 최고 기록 문구를 다시 읽는다 (기록 초기화 반영) */
  async openSettings() {
    await openSettings(this.overlay, { inRun: false });
    const rec = storage.getJSON('7pm.best14', {});
    this.bestText.text = rec.bestDay ? `최고 기록 ${rec.bestDay}일차, 대관식 ${rec.victories ?? 0}회` : '시곗바늘이 자정을 가리키면, 왕관의 주인이 정해진다';
  }

  select(k, instant = false) {
    if (k === this.index && !instant) return; // 이미 고른 공주면 아무 일도 없음
    this.index = k;
    const p = PRINCESSES[k];
    if (!instant) sfx.tick();
    this.gems.forEach((g, i) => {
      const on = i === k, col = PRINCESSES[i].color;
      g.ring.clear()
        .circle(0, 0, 58).fill({ color: C.goldDark })
        .circle(0, 0, 54).fill({ color: on ? col : shadeNum(col, -0.35) })
        .circle(0, 0, 48).stroke({ color: on ? 0xffffff : C.gold, width: on ? 4 : 2 });
      tweenTo(g, { 'scale.x': on ? 1.15 : 0.92, 'scale.y': on ? 1.15 : 0.92, y: on ? this.L.gemYOn : this.L.gemY }, 180, ease.outBack);
    });
    const to = dayAngle(k + 1);
    const from = this.dial.hand.rotation % (Math.PI * 2);
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (instant) this.dial.hand.rotation = to;
    else tween(500, (_t, e) => { this.dial.hand.rotation = from + d * e; }, ease.outElastic);
    this.renderInfo(p, instant);
  }

  renderInfo(p, instant) {
    const box = this.info;
    box.removeChildren().forEach((o) => o.destroy({ children: true }));
    const PW = 960, GAP = 14, PAD = 46, MINH = 560;
    const col = new Container(); // 내용 전체: 측정한 높이로 쌓은 뒤 패널 안에서 세로 가운데 정렬
    box.addChild(col);
    // o 의 세로 범위를 parent 좌표계로 측정
    const span = (parent, o) => { const b = o.getBounds(); return { t: parent.toLocal({ x: 0, y: b.y }).y, b: parent.toLocal({ x: 0, y: b.y + b.height }).y }; };
    /** o 를 parent 안에서 상단이 y 가 되도록 옮기고 높이를 돌려준다 */
    const placeTop = (parent, o, y) => { parent.addChild(o); o.y += y - span(parent, o).t; const s2 = span(parent, o); return s2.b - s2.t; };
    let cur = 0;

    // 헤더: 왼쪽 초상, 오른쪽 리본 · 이름 · 인용구 (높이가 큰 쪽 기준 가운데)
    const head = new Container();
    col.addChild(head);
    const cam = makeCameo(`portrait:${p.id}`, 92, C.gold);
    cam.x = -310;
    const right = new Container();
    head.addChild(cam, right);
    const rib = makeRibbon(p.title, { width: 400, height: 64, color: p.color, textColor: p.deep, size: 34, border: C.goldDark });
    const name = makeText(p.nameKo, { size: 58, bold: true, fill: C.wine });
    const blurb = makeText(`“${p.blurb}”`, { size: 28, fill: C.ink, wrap: 500 });
    let ry = 0;
    for (const o of [rib, name, blurb]) { o.x = 120; ry += placeTop(right, o, ry) + 12; }
    ry -= 12;
    const camH = span(head, cam);
    const hh = Math.max(ry, camH.b - camH.t);
    right.y = (hh - ry) / 2;
    cam.y += (hh - (camH.b - camH.t)) / 2 - camH.t;
    cur = hh + GAP;

    // 패시브 박스
    const pas = new Container();
    pas.addChild(new Graphics().roundRect(-140, 0, 520, 100, 16).fill({ color: C.wine, alpha: 0.92 }).stroke({ color: C.gold, width: 2 }));
    const pasL = makeText('공주의 가호', { size: 22, fill: C.gold });
    pasL.position.set(120, 28);
    const pasT = makeText(p.passiveText, { size: 30, bold: true, fill: C.goldLight });
    pasT.position.set(120, 68);
    fitText(pasT, 490);
    pas.addChild(pasL, pasT);
    col.addChild(pas);
    pas.y = cur; cur += 100 + GAP;

    // 키워드 줄
    const defs = this.mgr.data.cards.filter((c) => c.princess === p.id);
    const kws = [...new Set(defs.flatMap((d) => Object.keys(d.kw ?? {})))];
    const kwT = makeText(`키워드: ${kwLabel(Object.fromEntries(kws.map((k) => [k, 1]))).replace(/ 1/g, '')}`, { size: 24, fill: C.goldDark, wrap: 860 });
    cur += placeTop(col, kwT, cur) + GAP;

    // 대표 카드 3장 미리보기
    const row = new Container();
    [0, 2, 3].forEach((idx, j) => {
      const v = new CardView({ def: defs[idx], level: 1 });
      v.scale.set(0.54);
      v.position.set(-300 + j * 300, 0);
      row.addChild(v);
    });
    cur += placeTop(col, row, cur) + GAP;
    const total = cur - GAP; // 마지막 간격 제외
    col.y = -total / 2;
    const panel = makePanel(PW, Math.max(MINH, total + PAD * 2)); // 위아래 여백이 같도록 내용 높이에 맞춘다
    box.addChildAt(panel, 0);
    if (!instant) {
      box.alpha = 0;
      tween(200, (_t, e) => { box.alpha = e; box.x = this.L.infoX + 30 * (1 - e); }, ease.outCubic);
    }
  }

  async start() {
    this.startBtn.setEnabled(false);
    sfx.chime();
    try {
      // 나머지 카드 아트가 아직 로드 중이면 기다린다 (보통 이미 끝나 있음)
      let done = false;
      const wait = cardsReady().then(() => { done = true; });
      await Promise.resolve();
      if (!done) { this.startBtn.setLabel('준비 중…'); await wait; }
      await this.mgr.go('run', { princessId: PRINCESSES[this.index].id });
    } catch (e) {
      console.error('[start]', e);
      this.startBtn.setLabel('운명 시작');
    } finally {
      if (!this.startBtn.destroyed) this.startBtn.setEnabled(true);
    }
  }
}
