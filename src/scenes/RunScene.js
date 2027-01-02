// 메인 게임 씬: 일차 시작 → (이벤트) → 도전장 → 준비(손패 1장 남기기) → 전투 → 보상 → 다음 날
import { adSlot } from '../core/adSlot.js';
import { Container, Graphics, Sprite } from 'pixi.js';
import { ClockDial } from '../view/ClockDial.js';
import { getTexture, getOval } from '../assets/AssetLoader.js';
import { PRINCESS_BY_ID, reignTitle } from '../data/princesses.js';
import { EVENT_INFO } from '../data/events.js';
import { Run, FINAL_DAY, HAND_KEEP } from '../logic/run.js';
import { heartRule } from '../core/heartRule.js';
import { buildSide, starsOf, isTurret } from '../logic/stats.js';
import { sfx } from '../core/sfx.js';
import { playBgm, preloadBgm, stopBgm } from '../core/bgm.js';
import { format } from '../core/bignum.js';
import { saveRecord } from '../core/record.js';
import { C } from '../view/theme.js';
import { makeText, makeButton, makeCameo, darkPlate, flatSlab, dashedRoundRect, icon, drawIcon, toast, fitText, layBackdrop } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { Hud, HUD } from '../view/Hud.js';
import { BoardView } from '../view/BoardView.js';
import { V, LAYOUT, slotPos, fitOverlay, overlayY } from '../view/layout.js';
import { HandView } from '../view/HandView.js';
import { longPress } from '../view/press.js';
import { CombatPlayer, SecondHand } from '../view/CombatPlayer.js';
import { showInspect, showBanner, chooseCard, chooseOption, showShop, showClock, modal } from '../view/overlays.js';
import { showVersus } from '../view/versus.js';
import { showSpellFocus } from '../view/spellFocus.js';
import { tween, tweenTo, tweenConfig, UI_QUICK, wait, ease } from '../view/tween.js';
import { showTutorial, tutorialHidden, once } from '../view/Tutorial.js';
import { Dialogue, breakLines } from '../view/SpeechBubble.js';
import { pickLine } from '../data/lines.js';

const DISCARD = LAYOUT.discard, DECK = LAYOUT.deck; // 화면 크기가 바뀌면 값이 바뀌는 같은 객체
const SHADOW_TINT = 0x8a7fb5; // 그림자 공주: 내 공주 초상을 어둡게 물들인다
let battleSpeed = 1; // 전투 배속 (세션 동안 유지)

export class RunScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
    this.phase = 'init';
  }

  async enter({ princessId, run } = {}) {
    this.run = run ?? new Run({ princessId, cards: this.mgr.data.cards, seed: (Math.random() * 1e9) | 0, heartRule: heartRule() });
    adSlot.mark(this.run.princess);
    tweenConfig.ui = UI_QUICK; // 전투 재생 밖의 연출은 0.75배 길이
    this.build();
    this.refreshBoard();
    this.syncHand(false);
    await this.nextDay();
  }

  exit() { clearTimeout(this.settle); this.fx?.destroy(); tweenConfig.battle = tweenConfig.boost = tweenConfig.ui = 1; }

  /** 조작할 것이 없는 연출 구간. 화면을 누르면 그 구간이 끝날 때까지 빨리 넘긴다 */
  setRitual(on) { this.ritual = on; tweenConfig.boost = 1; }

  // ---- 화면 구성 ------------------------------------------------------------

  build() {
    const c = this.container;
    // 연출 넘기기는 캔버스에서 직접 듣는다. 장면을 static 으로 만들면 보드 그림까지 입력 대상이 되어 보드 누르기(onBoardTap)를 가린다
    const canvas = this.mgr.app.canvas, skip = () => { if (this.ritual) tweenConfig.boost = 6; };
    canvas.addEventListener('pointerdown', skip);
    c.once('destroyed', () => canvas.removeEventListener('pointerdown', skip));
    this.world = new Container();
    this.ui = new Container();
    this.fxLayer = new Container();
    this.bubbleLayer = new Container();
    this.dragLayer = new Container();
    this.overlay = new Container();
    c.addChild(this.world, this.ui, this.fxLayer, this.bubbleLayer, this.dragLayer, this.overlay);
    this.fx = new Fx(this.fxLayer, this.world);
    // 말풍선은 각 초상 바로 아래에 뜨고 꼬리가 위로 초상을 가리킨다 (HUD 글자, 버튼을 가리지 않는다)
    this.talk = new Dialogue(this.bubbleLayer, {
      player: { get x() { return HUD.me.x; }, y: HUD.me.y + 58, align: 'left' },
      enemy: { get x() { return HUD.foe.x; }, y: HUD.foe.y + 58, align: 'right' },
    });

    this.board = new BoardView();
    this.hand2 = new SecondHand();
    this.world.addChild(this.board, this.hand2);
    // 보이는 창: 화면 흔들림(최대 ±30)으로 world 가 HUD(위, ~198)나 전투 저울(아래, ~1385) 위로 넘어가지 않게 자른다.
    // 창은 흔들리지 않는 바깥 컨테이너에 둔다. 축 정렬 사각 마스크는 가위 자르기로 처리돼 비용이 작다
    const view = (this.view = new Graphics());
    view.label = 'worldView';
    this.container.addChild(view);
    this.world.mask = view;
    // 보드 탭 영역 (슬롯 탭 배치 / 카드 확대)
    const hit = (this.boardHit = new Graphics());
    hit.eventMode = 'static';
    hit.on('pointertap', (e) => this.onBoardTap(this.toStage(e.global)));
    longPress(hit, (at) => this.onBoardLongPress(this.toStage(at)));
    this.world.addChildAt(hit, 0);

    this.hud = new Hud(this.run, this.fx, { onHelp: () => this.openHelp() });
    this.ui.addChild(this.hud);
    this.buildEnemyHeader();
    this.buildBottom();
    this.layout();
  }

  /** 모든 UI 를 지금 화면 크기의 앵커에 붙인다. 화면 크기나 광고 칸이 바뀔 때마다 main.js 가 부른다 */
  layout() {
    if (!this.handView) return;
    const L = LAYOUT, [z0] = L.zone.enemy, [, z1] = L.zone.player;
    layBackdrop(this.container);
    fitOverlay(this.overlay);
    // 위
    this.hud.layout();
    if (this.enemyHeader.visible && this.run.rival) this.setEnemyHeader(this.run.rival);
    // 가운데
    this.board.layout();
    this.hand2.layout();
    this.view.clear().rect(V.left, HUD.h, V.W, z1 + 38 - HUD.h).fill({ color: 0xffffff });
    this.boardHit.clear().rect(V.left, z0, V.W, z1 - z0).fill({ color: 0xffffff, alpha: 0.001 });
    this.hint.position.set(540, z1 + 32); // 진영 판 아래
    this.swapBar.y = z1 + 64; // 후열 숫자를 가리지 않게 판 아래. 맞교환 중에는 손패를 쓰지 않아 겹쳐도 된다
    // 아래
    this.discardZone.position.set(DISCARD.x, DISCARD.y);
    this.deck.position.set(DECK.x, DECK.y);
    this.status.position.set(L.status.x, L.status.y);
    this.status.scale.set(L.status.scale);
    this.handView.place();
    if (this.handView.away) this.handView.y = this.awayY();
    else if (this.phase === 'swap') this.handView.y += this.swapDrop();
    this.handView.layout(0);
    // 전투
    this.roundText.y = L.battle.roundY;
    this.speedBtn.y = this.skipBtn.y = L.bottomY;
    this.speedLabel.position.set(330, L.bottomY - 82);
    this.scaleA.y = this.scaleB.y = this.scaleTitle.y = L.battle.textY;
    if (this.balanceK !== undefined) this.drawBalance();
    // 움직이던 카드는 옛 자리에 내려앉을 수 있다 → 움직임이 끝난 뒤 한 번 더 맞춘다
    clearTimeout(this.settle);
    if (this.phase === 'init' || this.phase === 'battle') return;
    this.settle = setTimeout(() => { if (!this.container.destroyed && this.phase !== 'battle') { this.board.layout(); this.handView.layout(120); } }, 700);
  }

  /** 맞바꾸기 중 손패를 안내 바 아래로 내리는 거리 (좁은 화면에서만 0보다 크다) */
  swapDrop() { const h = LAYOUT.hand; return Math.max(0, this.swapBar.y + 42 + 16 - (h.y - 150 * h.scale)); }

  /** 전투 중 손패가 내려가 있는 자리 */
  awayY() { return V.H + 230; }

  /** 적 정보: 최상단 HUD 오른쪽 (초상, 이름, 패시브). 일차는 HUD 가운데 한 곳에만 둔다 */
  buildEnemyHeader() {
    const h = (this.enemyHeader = new Container());
    this.ui.addChild(h);
    h.visible = false;
  }

  setEnemyHeader(rival) {
    const p = PRINCESS_BY_ID[rival.princessId];
    const h = this.enemyHeader;
    h.removeChildren().forEach((o) => o.destroy({ children: true }));
    const cam = makeCameo(`portrait:${p.id}`, 40, rival.boss ? C.goldLight : C.gold);
    cam.position.set(HUD.foe.x, HUD.foe.y);
    if (rival.mirror) cam.tint = SHADOW_TINT;
    const { right, w } = HUD.foeText;
    const name = makeText(rival.mirror ? `그림자 ${p.nameKo}` : `${p.title} ${p.nameKo}`, { size: 30, fill: rival.boss ? C.goldLight : C.rose, anchor: [1, 0.5] });
    name.position.set(right, 52);
    fitText(name, w);
    // 패시브: 한 줄에 안 들어가면 가운데 가까운 공백에서 두 줄
    const pas = makeText(p.passiveText, { size: 22, fill: C.cream, anchor: [1, 0.5], align: 'right', lineHeight: 28 });
    if (pas.width > w) pas.text = breakLines(p.passiveText);
    fitText(pas, w);
    pas.position.set(right, 108);
    h.addChild(cam, name, pas);
    h.visible = true;
  }

  buildBottom() {
    const ui = this.ui;
    // 버리기 존: 평소 점선, 끌던 카드가 위에 겹치면 실선. 선은 한 번만 그려 두고 보이기만 바꾼다
    const dz = (this.discardZone = new Container());
    const bx = -DISCARD.w / 2, by = -DISCARD.h / 2;
    const fill = new Graphics().roundRect(bx, by, DISCARD.w, DISCARD.h, 28).fill({ color: 0x26365c, alpha: 0.55 });
    this.discardDash = dashedRoundRect(new Graphics(), bx, by, DISCARD.w, DISCARD.h, 28, 22, 16)
      .stroke({ color: C.cream, width: 6, cap: 'round' });
    this.discardSolid = new Graphics().roundRect(bx, by, DISCARD.w, DISCARD.h, 28)
      .fill({ color: C.goldLight, alpha: 0.18 }).stroke({ color: C.goldLight, width: 7 });
    this.discardSolid.visible = false;
    const dl = makeText('버리기', { size: 38, fill: C.cream });
    dz.addChild(fill, this.discardDash, this.discardSolid, dl);
    dz.eventMode = 'static'; dz.cursor = 'pointer';
    dz.on('pointertap', () => {
      if (this.phase !== 'prep') return;
      const v = this.handView.selected;
      if (v && this.run.canSpend) this.doDiscard(v);
      else this.deny(v ? '마지막 1장은 다음 날로 이월돼요' : '버릴 카드를 먼저 고르세요');
    });
    // 카드 풀(덱)
    const dk = (this.deck = new Container());
    for (let k = 2; k >= 0; k--) {
      const b = new Sprite(getTexture('frame:back'));
      b.anchor.set(0.5); b.width = 104; b.height = 141; b.position.set(k * 4, -k * 4);
      dk.addChild(b);
    }
    this.deckText = makeText('', { size: 24, bold: true, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 5 });
    this.deckText.y = 88;
    dk.addChild(this.deckText);
    dk.eventMode = 'static';
    dk.on('pointertap', () => { if (this.phase === 'battle') return; sfx.click(); toast(this.overlay, `카드 풀 ${this.run.pool.length}장, 같은 카드는 겹쳐 레벨업`); });

    // 하단 안내판 (전투는 손패가 1장이 되면 자동 시작 — 버튼 없음)
    const sbar = (this.status = new Container());
    // 전투까지 더 쓸 장수: 카드 ×N → 검
    const cardIcon = new Sprite(getTexture('frame:back'));
    cardIcon.anchor.set(0.5); cardIcon.width = 58; cardIcon.height = 79; cardIcon.x = -140;
    this.statusText = makeText('', { size: 54, bold: true, fill: C.goldLight });
    this.statusText.x = -44;
    const arrow = new Graphics().roundRect(38, -5, 36, 10, 5).poly([68, -20, 96, 0, 68, 20]).fill({ color: C.cream });
    const sword = drawIcon(new Graphics(), 'sword', 64, C.goldLight); sword.x = 146;
    sbar.addChild(darkPlate(460, 124, 34, 0.85), cardIcon, this.statusText, arrow, sword);
    this.hint = makeText('카드를 드래그&드롭 또는 길게 누르기', { size: 24, fill: C.cream });
    this.hint.alpha = 0.75;

    this.handView = new HandView({
      dragLayer: this.dragLayer,
      toStage: (g) => this.toStage(g),
      onTap: (v) => this.onHandTap(v),
      onLongPress: (v) => this.inspect(v),
      onDragStart: (v) => this.onDragStart(v),
      onDragMove: (v, p) => this.onDragMove(v, p),
      onDrop: (v, p) => this.onDrop(v, p),
    });
    ui.addChild(dz, dk, this.status, this.hint, this.handView);

    // 운명 뒤바꾸기 대상 지정 바: 안내 문구 + 취소 (손패 위, 내 후열 아래 띠)
    const sw = (this.swapBar = new Container());
    this.swapPrompt = makeText('', { size: 36, bold: true, fill: C.goldLight });
    this.swapPrompt.position.set(408, 0); // 안내 판(640)+틈(24)+취소(240)를 540 에 가운데 정렬
    const swCancel = makeButton('취소', { width: 240, height: 84, size: 34, onTap: () => this.cancelSwap() });
    swCancel.position.set(872, 0);
    const swPlate = darkPlate(640, 84, 40, 0.92);
    swPlate.position.set(408, 0);
    sw.addChild(swPlate, this.swapPrompt, swCancel);
    sw.visible = false;
    ui.addChild(sw);

    // 전투 컨트롤
    const bb = (this.battleBar = new Container());
    this.roundText = makeText('', { size: 52, bold: true, fill: C.goldLight, title: false });
    this.roundText.x = 540;
    this.speedBtn = makeButton(`×${battleSpeed}`, { width: 220, height: 110, size: 44, dark: true, onTap: () => this.cycleSpeed() });
    this.speedBtn.x = 330;
    this.skipBtn = makeButton('건너뛰기', { width: 300, height: 110, size: 38, dark: true, onTap: () => this.player?.setSkip() });
    this.skipBtn.x = 720;
    const sl = (this.speedLabel = makeText('전투 배속', { size: 24, fill: C.cream }));
    // 운명의 저울: 양 진영 HP 합 비율
    this.balance = new Graphics();
    this.scaleA = makeText('', { size: 28, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.scaleB = makeText('', { size: 28, bold: true, fill: 0xff9ab0, anchor: [1, 0.5] });
    this.scaleA.x = 90; this.scaleB.x = 990;
    const st = (this.scaleTitle = makeText('운명의 저울', { size: 24, fill: C.cream })); st.x = 540;
    bb.addChild(this.roundText, this.speedBtn, this.skipBtn, sl, this.balance, this.scaleA, this.scaleB, st);
    bb.visible = false;
    ui.addChild(bb);
  }

  toStage(g) { return this.container.toLocal(g); }

  /** 할 수 없는 조작: 거절음과 안내 */
  deny(text) { sfx.deny(); if (text) toast(this.overlay, text, 1300); }

  // ---- 상태 → 화면 ------------------------------------------------------------

  statMaps() {
    const r = this.run;
    if (r.rival) {
      const { A, B } = r.sides();
      return { A: new Map(A.map((u) => [u.uid, u])), B: new Map(B.map((u) => [u.uid, u])) };
    }
    const A = buildSide(r.board, r.defs, { passive: r.passive, mods: r.mods, gold: r.gold });
    return { A: new Map(A.map((u) => [u.uid, u])), B: new Map() };
  }

  refreshBoard() {
    const m = this.statMaps();
    this.board.sync('player', this.run.board, this.run.defs, m.A);
    if (this.run.rival && this.board.views.enemy.size) this.board.sync('enemy', this.run.rival.board, this.run.defs, m.B);
    this.deckText.text = `풀 ${this.run.pool.length}`;
  }

  /** run.hand 에 있는데 손패 뷰에 없는 카드를 덱에서 날려 추가 */
  async syncHand(animate = true, from = DECK) {
    const have = new Set(this.handView.cards.map((v) => v.card.uid));
    const fresh = this.run.hand.filter((c) => !have.has(c.uid));
    for (const card of fresh) {
      this.handView.add(card, this.run.defs[card.defId], animate ? from : null);
      if (animate) { sfx.draw(); this.handView.layout(300); await wait(110); }
    }
    await this.handView.layout(animate ? 300 : 0);
  }


  updatePrep() {
    const r = this.run;
    this.statusText.text = `×${Math.max(0, r.hand.length - HAND_KEEP)}`;
    this.status.visible = true;
    this.hud.setGold(r.gold);
  }

  // ---- 하루 흐름 ----------------------------------------------------------------

  async nextDay() {
    playBgm('prep');
    this.phase = 'dawn';
    this.setRitual(true);
    this.handView.enabled = false;
    this.status.visible = false;
    const r = this.run;
    const goldBefore = r.gold;
    const { income, event } = r.startDay();
    this.hud.refresh();
    this.hud.setGold(goldBefore, false);
    if (r.rival.boss) void preloadBgm('boss'); // 상대가 정해지는 순간 바로 바뀌게 미리 받는다
    const boss = r.day === FINAL_DAY;
    // 일차 시계는 첫날과 대관식 날만. 다른 날은 도전자 시계(spinClock)가 일차를 함께 보여준다
    if (r.day === 1 || boss) await showClock(this.overlay, Math.min(r.day, FINAL_DAY), {
      title: boss ? '자정, 대관식 무도회' : `${r.day}일차`,
      sub: boss ? '열두 번째 종이 울린다' : r.day > FINAL_DAY ? `집권 ${r.day - FINAL_DAY}일째` : `대관식까지 ${FINAL_DAY - r.day}일`,
      onTick: () => sfx.tick(),
    });
    if (r.day === FINAL_DAY + 1) await showBanner(this.overlay, '집권 모드', { color: 0x8a6414, sub: `${reignTitle(r.princess, true)} ${r.princess.nameKo}의 치세가 시작된다`, hold: 1100 });
    this.hud.refresh();
    this.hud.setGold(goldBefore, false);
    // 골드 수입
    this.fx.floatText(540, 300, `+${income} 골드`, { color: C.goldLight, size: 44 });
    sfx.coin();
    this.fx.coins({ x: 540, y: 340 }, this.hud.goldPos(), Math.min(8, income), () => sfx.coin()).then(() => { if (!this.hud.destroyed) this.hud.setGold(r.gold); });
    await this.syncHand(true);
    if (event) { this.setRitual(false); await this.runEvent(event); this.setRitual(true); }
    if (r.rival.usurper) {
      const p = PRINCESS_BY_ID[r.rival.princessId];
      const josa = (p.nameKo.charCodeAt(p.nameKo.length - 1) - 0xac00) % 28 ? '이' : '가';
      sfx.bossBell();
      await showBanner(this.overlay, '반란!', { sub: `${p.title} ${p.nameKo}${josa} 왕관을 노린다`, hold: 1100 });
    }
    await this.challenge();
    this.enterPrep();
    if (r.day === 1 && !tutorialHidden()) await this.openHelp(); // 새 런 1일차 준비 시작 시 도움말 자동 표시 (다시 보지 않기 전까지)
    await this.maybeAutoBattle(); // 손패가 처음부터 1장 이하면 바로 전투
  }

  /** 도움말 모달 (전투 중에는 열지 않음) */
  async openHelp() {
    if (this.phase === 'battle' || this.phase === 'starting' || this.helpOpen) return;
    this.helpOpen = true;
    await showTutorial(this.overlay, { cards: this.run.cards });
    this.helpOpen = false;
    this.maybeAutoBattle();
  }

  /** 처음 한 번만 보이는 안내 토스트 */
  hintOnce(key, text) { if (once(`hint.${key}`)) toast(this.overlay, text, overlayY(LAYOUT.zone.player[1] - 40)); }

  async runEvent(kind) {
    const r = this.run, info = EVENT_INFO[kind];
    playBgm('event');
    if (kind === 'shop') {
      await showShop(this.overlay, r, { onBuy: () => this.hud.setGold(r.gold), onReroll: () => this.hud.setGold(r.gold) });
      await this.syncHand(true, { x: 540, y: V.H * 0.47 });
    } else {
      const op = await chooseOption(this.overlay, r.eventChoices(kind), info);
      r.applyChoice(op);
      toast(this.overlay, `${op.name} — ${op.desc}`, 1000);
      this.hud.refresh();
    }
    playBgm('prep');
    this.refreshBoard();
  }

  /** 도전자 결정 연출: 큰 시계가 현재 일차를 보여준 뒤 바늘이 한 바퀴 돌아 도전자의 보석(보스는 왕관)에 멈춘다 */
  async spinClock(rival) {
    const r = this.run, p = PRINCESS_BY_ID[rival.princessId];
    const m = modal(this.overlay, { dim: 0.85 });
    const dial = new ClockDial(300);
    dial.position.set(540, 860);
    dial.setDay(Math.min(r.day, FINAL_DAY));
    const plain = r.day !== 1 && !rival.boss;
    const t = makeText(plain ? `${r.day}일차` : '오늘의 도전자는…', { size: 60, bold: true, fill: C.goldLight });
    t.position.set(540, 410);
    const s = makeText(' ', { size: 44, fill: C.cream });
    s.position.set(540, 1290);
    m.addChild(dial, t, s);
    await wait(150);
    const queen = rival.boss && !rival.mirror; // 보스를 대체한 미러전은 내 보석에 멈춘다
    await dial.spinToRival(queen ? -1 : rival.princessId, { laps: 1, ms: 800, onTick: () => sfx.tick() });
    if (rival.boss) playBgm('boss', { fade: 0.3 }); // 매치된 순간부터 전투가 끝날 때까지 이어진다
    if (queen) sfx.bossBell(); else sfx.rival();
    t.text = queen ? '자정의 여왕' : rival.mirror ? `그림자 ${p.nameKo}` : p.nameKo;
    s.text = rival.usurper ? '찬탈자' : rival.boss ? '대관식 무도회' : rival.mirror ? '미러전' : p.title;
    await wait(rival.boss ? 700 : 300);
    await m.close();
  }

  /** 대전 화면: 두 공주의 큰 초상과 인사 대사 */
  async versus(rival, { me: meKind = 'intro', foe: foeKind = 'intro', winner } = {}) {
    const me = this.run.princess, foe = PRINCESS_BY_ID[rival.princessId];
    const side = (p, who, kind) => ({ id: p.id, title: p.title, name: p.nameKo, color: p.color, line: this.lineOf(who, kind) });
    const enemy = side(foe, 'enemy', foeKind);
    if (rival.mirror) Object.assign(enemy, { title: '미러전', name: `그림자 ${foe.nameKo}`, tint: SHADOW_TINT });
    const mine = side(me, 'player', meKind);
    mine.title = reignTitle(me, this.run.endless); // 집권 모드: '~의 여왕'
    await showVersus(this.overlay, { me: mine, foe: enemy, winner });
  }

  async challenge() {
    const r = this.run, rival = r.rival;
    await this.spinClock(rival);
    await this.versus(rival);
    this.setEnemyHeader(rival);
    const h = this.enemyHeader;
    h.x = 420; // 오른쪽 밖에서 들어온다
    sfx.whoosh();
    await tweenTo(h, { x: 0 }, 380, ease.outCubic);
    // 적 카드: 뒷면으로 떨어진 뒤 차례로 뒤집힘
    this.board.clearSide('enemy');
    const m = this.statMaps();
    this.board.sync('enemy', rival.board, r.defs, m.B, { faceUp: false });
    const views = [...this.board.views.enemy.values()];
    await Promise.all(views.map((v, k) => wait(k * 70).then(() => this.board.dropIn(v))));
    for (const v of views) { sfx.flip(); v.flip(true, 220); await wait(90); }
    await wait(300);
  }

  /** 공주 대사 한 줄 (kind: intro/win/lose/bigHit/defect/lowHp) */
  lineOf(side, kind) {
    const me = this.run.princess.id, foe = this.run.rival?.princessId;
    return pickLine(side === 'player' ? me : foe, kind);
  }
  say(side, kind, hold) { return this.talk.say(side, this.lineOf(side, kind), { hold }); }
  sayMaybe(side, kind) { this.talk.trigger(side, this.lineOf(side, kind), { hold: 1500 }); }

  enterPrep() {
    this.phase = 'prep';
    void preloadBgm(this.run.rival.boss ? 'boss' : 'battle');
    this.board.layout(); // 연출 도중 화면 크기가 바뀌었어도 제자리에서 시작
    this.setRitual(false);
    this.handView.enabled = true;
    this.hint.visible = this.run.day <= 3;
    this.updatePrep();
  }

  /** 손패가 1장이 되면(연출·모달이 모두 끝난 뒤) 자동으로 전투 시작 */
  async maybeAutoBattle() {
    if (this.phase !== 'prep' || !this.run.ready || this.helpOpen || this.run.pendingDiscover || this.run.pendingRewind) return;
    this.phase = 'starting';
    this.handView.enabled = false;
    this.handView.selected = null;
    this.board.highlight({});
    this.hint.visible = false;
    this.hintOnce('ready', '손패가 1장 남으면 전투가 시작돼요');
    sfx.battleStart();
    this.fx.flash(C.goldLight, 0.3, 350);
    await showBanner(this.overlay, '전투 개시', { hold: 300 });
    await this.battle();
  }

  // ---- 준비 단계 입력 ---------------------------------------------------------

  validMap(card) {
    const map = {};
    for (const { row, i } of this.run.slots()) {
      const a = this.run.dropAction(card, { row, i });
      if (a) map[row + i] = a;
    }
    return map;
  }

  needsNoTarget(card) {
    const d = this.run.def(card);
    return d.type === 'spell' && !d.spell.target;
  }

  onDragStart(v) {
    this.handView.selected = null;
    this.hoverKey = null;
    this.valid = this.validMap(v.card);
    this.board.highlight(this.valid);
    sfx.pickup();
  }

  onDragMove(v, p) {
    const s = this.board.slotAt(p);
    const key = s ? s.row + s.i : null;
    if (key !== this.hoverKey) {
      this.hoverKey = key;
      const map = { ...this.valid };
      if (key && map[key]) map[key] = map[key] === 'replace' ? 'replace' : 'hover';
      this.board.highlight(map);
    }
    this.setDiscardOver(this.run.canSpend && this.overDiscard(p));
  }

  overDiscard(p) { return Math.abs(p.x - DISCARD.x) < DISCARD.w / 2 + 20 && Math.abs(p.y - DISCARD.y) < DISCARD.h / 2 + 30; }

  setDiscardOver(on) {
    this.discardDash.visible = !on;
    this.discardSolid.visible = on;
    this.discardZone.scale.set(on ? 1.08 : 1);
  }

  onDrop(v, p) {
    this.board.highlight({});
    this.setDiscardOver(false);
    if (this.phase !== 'prep') return false;
    if (this.overDiscard(p)) {
      if (!this.run.canSpend) { this.deny('마지막 1장은 다음 날로 이월돼요'); return false; }
      this.doDiscard(v);
      return true;
    }
    const slot = this.board.slotAt(p);
    if (this.needsNoTarget(v.card) && this.run.canSpend && (slot || p.y < LAYOUT.zone.player[1] - 12)) return this.tryCast(v);
    if (slot && this.run.dropAction(v.card, slot)) { this.doPlay(v, slot); return true; }
    if (!this.run.canSpend) this.deny('손패는 1장 남겨야 해요');
    else if (slot || p.y < LAYOUT.zone.player[0]) this.deny(); // 빈 곳이나 상대 진영
    return false;
  }

  onHandTap(v) {
    if (this.phase !== 'prep') return;
    sfx.click();
    this.handView.select(v);
    this.board.highlight(this.handView.selected ? this.validMap(v.card) : {});
    if (this.handView.selected && this.needsNoTarget(v.card)) toast(this.overlay, '보드를 눌러 주문 사용', 1300);
  }

  onBoardTap(p) {
    if (this.phase === 'swap') return this.onSwapTap(p);
    const sel = this.handView.selected;
    if (this.phase === 'prep' && sel) {
      const slot = this.board.slotAt(p);
      if (this.needsNoTarget(sel.card) && this.run.canSpend) { this.tryCast(sel); return; }
      if (slot && this.run.dropAction(sel.card, slot)) return this.doPlay(sel, slot);
      if (slot) this.deny();
      this.handView.select(sel); // 선택 해제
      this.board.highlight({});
      return;
    }
    const v = this.board.viewAtPoint(p);
    if (v && v.faceUp && this.phase !== 'battle') this.inspect(v);
  }

  /**
   * 대상 없는 주문 사용 시도. 쓸 수 없으면 토스트, 운명 뒤바꾸기는 대상 지정 모드로.
   * @returns {boolean} 카드가 소비되었는가 (false 면 손패로 되돌아감)
   */
  tryCast(v) {
    const why = this.run.castBlock(v.card);
    if (why) { this.deny(why); return false; }
    if (this.run.def(v.card).spell.type === 'swap') { this.startSwap(v); return false; }
    this.doPlay(v, null);
    return true;
  }

  // ---- 운명 뒤바꾸기: 내 카드 → 적 카드 대상 지정 ----------------------------------

  startSwap(v) {
    if (this.phase !== 'prep') return;
    this.phase = 'swap';
    this.swapState = { v, own: null, busy: false, pairs: this.run.swapPairs() };
    this.handView.enabled = false;
    this.handView.selected = null;
    this.handView.layout(180);
    this.hint.visible = false;
    this.status.visible = false;
    this.swapBar.visible = true;
    this.swapBar.alpha = 0;
    tweenTo(this.swapBar, { alpha: 1 }, 200);
    tweenTo(this.handView, { y: LAYOUT.hand.y + this.swapDrop() }, 200);
    sfx.chime();
    this.setSwapStep(1);
  }

  setSwapStep(step) {
    const { own, pairs } = this.swapState, r = this.run;
    this.swapPrompt.text = step === 1 ? '내 카드를 고르세요' : '적 카드를 고르세요';
    const mine = {}, foes = {};
    if (step === 1) {
      for (const { row, i } of r.slots()) if (pairs.some((q) => q.own.row === row && q.own.i === i)) mine[row + i] = 'cast';
    } else {
      mine[own.row + own.i] = 'hover';
      for (const q of pairs) if (q.own.row === own.row && q.own.i === own.i) foes[q.foe.row + q.foe.i] = 'cast';
    }
    this.board.highlight(mine);
    this.board.highlightEnemy(foes);
  }

  onSwapTap(p) {
    const st = this.swapState, r = this.run;
    if (!st || st.busy) return;
    const mine = this.board.slotAt(p);
    if (mine) {
      if (!r.slot(mine)) return;
      if (!st.pairs.some((q) => q.own.row === mine.row && q.own.i === mine.i)) return this.deny('이 카드는 맞바꿀 수 있는 적 카드가 없어요');
      sfx.click();
      st.own = mine;
      this.setSwapStep(2);
      return;
    }
    const foe = this.board.slotAt(p, 'enemy');
    if (foe && r.rival.board[foe.row][foe.i]) {
      if (!st.own) return this.deny('먼저 내 카드를 고르세요');
      if (!r.swapPlan(st.own, foe)) return this.deny('후열이 가득 차서 건물을 놓을 수 없어요');
      this.finishSwap(foe);
    }
  }

  cancelSwap() {
    const st = this.swapState;
    if (this.phase !== 'swap' || !st || st.busy) return;
    this.swapState = null;
    this.swapBar.visible = false;
    this.board.highlight({});
    this.board.highlightEnemy({});
    this.phase = 'prep';
    this.handView.enabled = true;
    this.handView.layout(200);
    tweenTo(this.handView, { y: LAYOUT.hand.y }, 200);
    this.updatePrep();
  }

  async finishSwap(foe) {
    const r = this.run, st = this.swapState;
    st.busy = true;
    const v = st.v, own = st.own;
    const res = r.swap(v.card.uid, own, foe);
    if (!res) { st.busy = false; return; }
    this.swapBar.visible = false;
    this.board.highlight({});
    this.board.highlightEnemy({});
    this.handView.remove(v);
    this.lift(v);
    this.handView.layout();
    tweenTo(this.handView, { y: LAYOUT.hand.y }, 200);
    // 주문 카드는 보드 중앙(전투선)에서 분홍 빛으로 사라진다
    sfx.cast();
    await tweenTo(v, { x: 540, y: LAYOUT.lineY + 130, rotation: 0, 'scale.x': 0.7, 'scale.y': 0.7 }, 240, ease.inCubic);
    this.fx.ring(v.x, v.y, { color: C.rose, r1: 220 });
    this.fx.burst(v.x, v.y, { n: 20, tex: 'spark', colors: [C.rose, 0xffffff], speed: 360, g: 0, life: 0.7, scale: 0.6 });
    v.destroy({ children: true });
    await this.swapFx(res);
    if (res.bonusGold) {
      this.fx.floatText(this.hud.goldPos().x + 60, 240, `+${res.bonusGold}`, { color: C.goldLight, size: 36 });
      sfx.coin();
    }
    this.swapState = null;
    await this.finishPlay(DECK);
  }

  /** 두 카드가 떠올라 분홍 실로 이어진 채 서로의 자리로 교차 이동 */
  async swapFx(res) {
    const { own, foe, ownTo, foeTo } = res;
    const a = this.board.viewAt('player', own.row, own.i), b = this.board.viewAt('enemy', foe.row, foe.i);
    if (!a || !b) { this.refreshBoard(); return; }
    const pa = slotPos('player', own.row, own.i), pb = slotPos('enemy', foe.row, foe.i);
    const da = slotPos('enemy', foeTo.row, foeTo.i), db = slotPos('player', ownTo.row, ownTo.i);
    const layer = this.board.cardLayer;
    layer.setChildIndex(a, layer.children.length - 1);
    layer.setChildIndex(b, layer.children.length - 1);
    a.setGlow(C.rose, 1.4); b.setGlow(C.rose, 1.4);
    const thread = new Graphics();
    this.fxLayer.addChild(thread);
    const draw = (alpha = 1, sag = 60) => {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      thread.clear()
        .moveTo(a.x, a.y).quadraticCurveTo(mx + sag, my, b.x, b.y).stroke({ color: 0xff5fa2, width: 12, alpha: 0.35 * alpha })
        .moveTo(a.x, a.y).quadraticCurveTo(mx + sag, my, b.x, b.y).stroke({ color: 0xffa8d0, width: 5, alpha });
      thread.circle(a.x, a.y, 9).fill({ color: 0xffd6e8, alpha }).circle(b.x, b.y, 9).fill({ color: 0xffd6e8, alpha });
    };
    sfx.whoosh();
    await tween(300, (_t, e) => { // 1) 떠오름
      a.y = pa.y - 40 * e; b.y = pb.y - 40 * e;
      a.scale.set(pa.scale * (1 + 0.2 * e)); b.scale.set(pb.scale * (1 + 0.2 * e));
      draw(e);
    }, ease.outCubic);
    sfx.defect();
    const lerp = (p, q, e) => ({ x: p.x + (q.x - p.x) * e, y: p.y - 40 + (q.y - p.y) * e, s: 1.2 * (p.scale + (q.scale - p.scale) * e) });
    await tween(800, (t, e) => { // 2) 교차 (서로 반대쪽으로 휘어 비켜 간다)
      const bow = Math.sin(t * Math.PI);
      const A = lerp(pa, da, e), B = lerp(pb, db, e);
      a.position.set(A.x + bow * 150, A.y); b.position.set(B.x - bow * 150, B.y);
      a.scale.set(A.s); b.scale.set(B.s);
      a.rotation = bow * 0.18; b.rotation = -bow * 0.18;
      draw(1, bow * 90);
      if (Math.random() < 0.7) this.fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, { n: 2, tex: 'spark', colors: [C.rose, 0xffffff], speed: 90, g: 0, life: 0.55, scale: 0.45, jitter: 30 });
    }, ease.inOutQuad);
    a.rotation = b.rotation = 0;
    // 3) 착지 (두 카드가 서로의 슬롯에 정확히 도착)
    a.position.set(da.x, da.y - 40); b.position.set(db.x, db.y - 40);
    a.scale.set(da.scale * 1.2); b.scale.set(db.scale * 1.2);
    await tween(240, (_t, e) => {
      a.y = da.y - 40 * (1 - e); b.y = db.y - 40 * (1 - e);
      a.scale.set(da.scale * (1.2 - 0.2 * e)); b.scale.set(db.scale * (1.2 - 0.2 * e));
      draw(1 - e);
    }, ease.inCubic);
    thread.destroy();
    sfx.place();
    this.fx.shake(10);
    for (const [pt, col] of [[da, C.rose], [db, C.goldLight]]) this.fx.ring(pt.x, pt.y, { color: col, r1: 200 });
    this.refreshBoard(); // 새 소유자의 뷰로 교체 (같은 위치·크기)
    this.board.highlightEnemy({});
    this.fx.floatText(db.x, db.y - 130, '내 카드가 됐어요!', { color: 0xffd6e8, stroke: 0x4a0a28, size: 40, ms: 1200 });
    await wait(450);
  }

  /** 카드 사용 후 공통 마무리: 보드/골드 갱신 → 진화 선물 → 되감기 선택 → 손패 보충 → 자동 전투 */
  async finishPlay(from) {
    const r = this.run;
    this.refreshBoard();
    this.hud.setGold(r.gold);
    if (r.pendingDiscover) await this.discover();
    if (r.pendingRewind) await this.rewindPick();
    this.phase = 'prep';
    await this.syncHand(true, from);
    this.handView.enabled = true;
    this.updatePrep();
    await this.maybeAutoBattle();
  }

  /** 되감기 태엽: 기록 속 카드 중 1장을 새 카드(Lv1)로 */
  async rewindPick() {
    const r = this.run;
    const id = await chooseCard(this.overlay, r.defs, r.pendingRewind, {
      title: '되감기 태엽', sub: '되돌릴 카드를 고르세요 (Lv1 새 카드)', color: 0x3a3f9a,
    });
    r.chooseRewind(id);
  }

  /** 카드 선택 다시 뽑기 옵션 (골드 소모, 런 내내 2·4·6… 증가). onNew 로 새 후보를 반영 */
  rerollOpts(poolFn, onNew) {
    const r = this.run;
    return {
      cost: () => r.rewardRerollCost(),
      gold: () => r.gold,
      go: (shown) => {
        const ids = r.rerollReward({ pool: poolFn(), shown });
        if (ids) { this.hud.setGold(r.gold); onNew?.(ids); }
        return ids;
      },
    };
  }

  inspect(v) {
    if (this.helpOpen) return null;
    sfx.flip();
    // 보드 카드는 지금 값(전투 중 체력 등)을 보여준다
    const stats = v.cur ? { ...(v.model.stats ?? v.def.stats), ...v.cur } : v.model.stats;
    return showInspect(this.overlay, { ...v.model, stats });
  }

  /** 보드 카드 길게 누르기: 내 카드와 상대 카드 모두. 전투 중에는 보는 동안 전투를 멈춘다 */
  onBoardLongPress(p) {
    const player = this.phase === 'battle' ? this.player : null;
    if (!player && this.phase !== 'prep' && this.phase !== 'swap') return;
    if (this.overlay.children.some((c) => c.bg)) return; // 다른 창이 떠 있음
    const v = this.board.viewAtPoint(p);
    if (!v || !v.faceUp) return;
    const m = this.inspect(v);
    if (m && player) m.on('destroyed', player.pause());
  }

  /** 손패 뷰를 드래그 레이어(스테이지 좌표)로 옮김 */
  lift(v) {
    const g = v.getGlobalPosition();
    this.dragLayer.addChild(v);
    const p = this.toStage(g);
    v.position.set(p.x, p.y);
  }

  async doDiscard(v) {
    if (!this.run.discard(v.card.uid)) return;
    this.handView.enabled = false;
    this.handView.remove(v);
    this.lift(v);
    this.board.highlight({});
    this.handView.layout();
    await tweenTo(v, { x: DISCARD.x, y: DISCARD.y - 20, 'scale.x': 0.4, 'scale.y': 0.4, rotation: 0.5 }, 220, ease.inQuad);
    this.fx.burst(DISCARD.x, DISCARD.y - 20, { n: 14, colors: [0xffa040, C.goldLight, 0x803020], speed: 200, g: -300, life: 0.7, scale: 0.6 });
    v.destroy({ children: true });
    sfx.coin();
    this.goldToast(DISCARD.x, DISCARD.y - DISCARD.h / 2 - 44);
    this.hud.setGold(this.run.gold);
    this.handView.enabled = true;
    this.updatePrep();
    await this.maybeAutoBattle();
  }

  /** 버리기 영역 바로 위에서 금화 +1 이 떠오르며 사라진다 (700ms) */
  goldToast(x, y) {
    const c = new Container();
    c.label = 'goldToast';
    const ci = icon('coin', 44); ci.x = -30;
    const t = makeText('+1', { size: 44, fill: C.goldLight }); t.x = 26;
    c.addChild(flatSlab(150, 72, { color: 0x26365c, r: 36 }), ci, t);
    c.position.set(x, y);
    this.fxLayer.addChild(c);
    tween(700, (k) => {
      c.y = y - 100 * ease.outCubic(k);
      c.alpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    }, ease.linear).then(() => c.destroy({ children: true }));
  }

  async doPlay(v, ref) {
    const r = this.run;
    const before = this.boardSnapshot(); // 주문 연출이 바뀐 값을 보여 줄 때 쓴다
    const res = r.play(v.card.uid, ref);
    if (!res) return;
    this.handView.enabled = false;
    this.handView.remove(v);
    if (v.parent !== this.dragLayer) this.lift(v);
    this.board.highlight({});
    this.handView.layout();
    const def = r.def(v.card);
    const target = ref ? slotPos('player', ref.row, ref.i) : { x: 540, y: LAYOUT.y.player.F + 79, scale: 1 };

    if (res.action === 'place' || res.action === 'replace') {
      const old = ref && this.board.viewAt('player', ref.row, ref.i);
      await tweenTo(v, { x: target.x, y: target.y, rotation: 0, 'scale.x': target.scale, 'scale.y': target.scale }, 180, ease.inCubic);
      if (old) { // 교체: 기존 카드 파괴
        this.fx.burst(old.x, old.y, { n: 18, tex: 'shard', colors: [C.ivory, C.gold], speed: 420, g: 900, life: 0.8, scale: 0.9 });
        sfx.death();
      }
      v.destroy({ children: true });
      this.refreshBoard();
      const nv = this.board.viewAt('player', ref.row, ref.i);
      sfx.place();
      this.fx.shake(5);
      this.fx.burst(target.x, target.y + 120 * target.scale, { n: 12, colors: [C.cream, C.goldLight], speed: 260, g: 300, life: 0.5, scale: 0.6, dir: -Math.PI / 2, spread: 2.6 });
      await nv?.pulse(0.06, 200);
    } else if (res.action === 'match') {
      const tv = this.board.viewAt('player', ref.row, ref.i);
      await tweenTo(v, { x: target.x, y: target.y, rotation: 0, 'scale.x': target.scale * 0.8, 'scale.y': target.scale * 0.8 }, 200, ease.inCubic);
      v.destroy({ children: true });
      await this.levelUpFx(tv, res.slot, res.starUp);
    } else {
      await this.castFx(v, def, res, target, before);
    }
    if (res.bonusGold) {
      this.fx.floatText(this.hud.goldPos().x + 60, 240, `+${res.bonusGold}`, { color: C.goldLight, size: 36 });
      sfx.coin();
    }
    await this.finishPlay(ref ? target : DECK);
  }

  /** 레벨업 연출 (+별 진화) */
  async levelUpFx(tv, slot, starUp) {
    this.refreshBoard();
    sfx.match(slot.level);
    this.fx.ring(tv.x, tv.y, { color: C.goldLight, r1: 220 });
    this.fx.burst(tv.x, tv.y, { n: 16, tex: 'spark', colors: [C.goldLight, 0xffffff], speed: 380, g: 200, life: 0.6, scale: 0.6 });
    this.fx.floatText(tv.x, tv.y - 120, `Lv ${slot.level}`, { color: C.goldLight, size: 46 });
    this.hintOnce('match', '레벨업! 3레벨마다 ★ 진화 + 선물 카드');
    await tv.pulse(0.18, 320);
    if (starUp) await this.starFx(tv, slot);
  }

  async starFx(tv, slot) {
    sfx.star();
    this.fx.flash(C.goldLight, 0.35, 400);
    this.fx.rays(tv.x, tv.y, { len: 460 });
    await tweenTo(tv.body, { 'scale.x': 0 }, 140, ease.inQuad);
    this.fx.burst(tv.x, tv.y, { n: 24, tex: 'star', colors: [C.goldLight, 0xffffff, 0xfff0a0], speed: 520, g: 400, life: 1.1, scale: 0.6 });
    await tweenTo(tv.body, { 'scale.x': 1 }, 220, ease.outBack);
    this.fx.shake(10);
    this.fx.floatText(tv.x, tv.y - 160, `★ ${starsOf(slot.level)} 진화!`, { color: 0xfff2b0, size: 54, ms: 1200 });
    await tv.pulse(0.25, 420);
  }

  async discover() {
    const r = this.run;
    const id = await chooseCard(this.overlay, r.defs, r.pendingDiscover, {
      title: '진화의 선물', sub: '한 장을 골라 손패에 넣으세요', color: 0x1b1f4a,
      reroll: this.rerollOpts(() => r.cards.map((c) => c.id), (ids) => { r.pendingDiscover = ids; }),
    });
    this.run.chooseDiscover(id);
  }

  /** 내 보드 카드의 지금 값: uid → { def, level, stats, kw, at } */
  boardSnapshot() {
    const { A } = this.statMaps(), out = new Map();
    for (const { s, row, i } of this.run.slots()) {
      if (s) out.set(s.uid, { def: this.run.defs[s.defId], level: s.level, stats: A.get(s.uid), kw: { ...s.kw }, at: slotPos('player', row, i) });
    }
    return out;
  }

  /** 주문 확대 연출에 올릴 카드들. 건물이 강해지면 오라를 받는 옆 카드도 함께 보여 준다 */
  focusItems(res, before) {
    const r = this.run, after = this.boardSnapshot();
    const uids = res.slot ? [res.slot.uid] : (res.targets ?? r.slots().filter((x) => x.s && r.defs[x.s.defId].type === 'unit')).map(({ row, i }) => r.board[row][i].uid);
    if (res.slot && res.starUp !== undefined && r.defs[res.slot.defId].type === 'building') {
      for (const [uid, a] of after) if (uid !== res.slot.uid && a.stats && ['atk', 'hp', 'loyalty', 'speed'].some((k) => a.stats[k] !== before.get(uid).stats[k])) uids.push(uid);
    }
    const pick = ({ level, stats, kw }) => ({ level, stats, kw });
    return uids.map((uid) => ({ def: after.get(uid).def, from: pick(before.get(uid)), to: pick(after.get(uid)), at: after.get(uid).at }));
  }

  async castFx(v, def, res, target, before) {
    const t = def.spell.type;
    sfx.cast();
    await tweenTo(v, { x: target.x, y: target.y, rotation: 0, 'scale.x': 0.7, 'scale.y': 0.7 }, 220, ease.inCubic);
    this.fx.burst(v.x, v.y, { n: 20, tex: 'spark', colors: [0x9fd4ff, C.goldLight, 0xffffff], speed: 360, g: 0, life: 0.7, scale: 0.6 });
    this.fx.ring(v.x, v.y, { color: 0x9fd4ff, r1: 200 });
    v.destroy({ children: true });
    if (t === 'gold') {
      if (res.gold > 0) await this.fx.coins({ x: 540, y: LAYOUT.y.player.F + 79 }, this.hud.goldPos(), Math.min(8, res.gold), () => sfx.coin());
      return;
    }
    if (t === 'rewind') {
      sfx.rewind();
      this.fx.ring(target.x, target.y, { color: 0xbcc2f2, r0: 260, r1: 20, ms: 500 }); // 되감기: 안쪽으로 모이는 고리
      await wait(250);
      return;
    }
    // 대상이 있는 주문: 대상 카드가 커지고 바뀐 값이 오른다
    if (t === 'invest' && res.gold < 0) {
      this.hud.setGold(this.run.gold);
      await this.fx.coins(this.hud.goldPos(), target, 6, () => sfx.coin());
    }
    const gone = res.removed && before.get(res.removed.uid);
    const note = t === 'copy' ? '사본 1장을 손패로' : t === 'invest' ? `공격, 체력 +${format(Math.round(res.pct))}%` : '';
    this.setRitual(true); // 누르면 빨리 넘어간다
    await showSpellFocus(this.overlay, {
      title: def.nameKo, note,
      doomed: gone ? { def: gone.def, from: gone, at: gone.at } : null,
      items: this.focusItems(res, before),
      onApply: () => this.refreshBoard(),
    });
    this.setRitual(false);
    const tv = res.ref && res.slot ? this.board.viewAt('player', res.ref.row, res.ref.i) : null;
    if (t === 'levelUp') {
      this.hintOnce('match', '레벨업! 3레벨마다 ★ 진화 + 선물 카드');
      if (res.starUp && tv) await this.starFx(tv, res.slot);
    } else this.fx.shake(5);
  }

  // ---- 전투 -----------------------------------------------------------------------

  cycleSpeed() {
    battleSpeed = battleSpeed === 1 ? 2 : battleSpeed === 2 ? 4 : 1;
    this.speedBtn.setLabel(`×${battleSpeed}`);
    if (!this.player?.skip) tweenConfig.battle = battleSpeed;
  }

  /** 운명의 저울 갱신 */
  updateScale(views) {
    const sum = { A: 0, B: 0 };
    for (const v of views.values()) if (v.visible && !v.destroyed) sum[v.side] += Math.max(0, v.cur?.hp ?? 0);
    this.hpSum = sum;
    const tot = sum.A + sum.B || 1, k = sum.A / tot;
    this.balanceK = k;
    this.drawBalance();
    this.scaleA.text = `아군 ${format(sum.A)}`;
    this.scaleB.text = `적 ${format(sum.B)}`;
  }

  drawBalance() {
    const x0 = 90, w = 900, y = LAYOUT.battle.barY, k = this.balanceK;
    this.balance.clear()
      .roundRect(x0 - 6, y - 18, w + 12, 36, 18).fill({ color: 0x12081a }).stroke({ color: C.gold, width: 2 })
      .roundRect(x0, y - 12, w * k, 24, 12).fill({ color: C.gold })
      .roundRect(x0 + w * k, y - 12, w * (1 - k), 24, 12).fill({ color: C.enemy })
      .circle(x0 + w * k, y, 16).fill({ color: C.goldLight }).stroke({ color: C.goldDark, width: 3 });
  }

  async battle() {
    const r = this.run;
    playBgm(r.rival.boss ? 'boss' : 'battle');
    this.phase = 'battle';
    this.handView.enabled = false;
    this.handView.selected = null;
    this.hint.visible = false;
    this.hud.setHelpEnabled(false);
    // 손패/안내판 숨김 → 전투 컨트롤
    this.handView.away = true;
    await Promise.all([
      tweenTo(this.handView, { y: this.awayY() }, 260, ease.inQuad),
      tweenTo(this.status, { alpha: 0 }, 200),
      tweenTo(this.discardZone, { alpha: 0 }, 200),
      tweenTo(this.deck, { alpha: 0 }, 200),
    ]);
    this.status.visible = false;
    this.battleBar.visible = true;
    this.battleBar.alpha = 0;
    tweenTo(this.battleBar, { alpha: 1 }, 200);

    const { events, end } = r.fight();
    // uid → 뷰 매핑
    const views = new Map();
    for (const [side, key] of [['player', 'A'], ['enemy', 'B']]) {
      for (const v of this.board.views[side].values()) {
        if (v.def.type !== 'unit' && !isTurret(v.def) && !v.def.kw?.healAura) continue; // 포탑·치유탑도 연출 대상
        v.side = key; v.slotRow = v.slot.row; v.slotI = v.slot.i;
        views.set(v.uid, v);
      }
    }
    tweenConfig.battle = battleSpeed;
    tweenConfig.ui = 1; // 전투 재생 속도는 배속 버튼만 따른다
    this.player = new CombatPlayer({
      views, fx: this.fx, hand: this.hand2, cardLayer: this.board.cardLayer,
      portraits: { A: HUD.me, B: HUD.foe },
      onEvent: (ev) => {
        this.updateScale(views);
        this.battleLines(ev, views);
        if (ev.type === 'defect') this.hintOnce('defect', '충성도가 0이 돼서 상대 편으로 변절했어요!');
      },
      onRound: (n) => { this.roundText.text = `라운드 ${n}`; tween(200, (t) => this.roundText.scale.set(1 + 0.2 * Math.sin(t * Math.PI)), ease.linear); },
    });
    this.hpStart = null;
    this.lowSaid = { A: false, B: false };
    this.updateScale(views);
    this.hpStart = { ...this.hpSum };
    await this.player.play(events);
    stopBgm({ fade: 1 });
    const skipped = this.player.skip;
    this.player = null;
    tweenConfig.ui = UI_QUICK;

    // 끝 대사 → (끝나면) 배너 / 패배 팝업 / 하트 / 보상. 건너뛰기 후에도 잠깐은 보이게 배속을 낮춘다.
    tweenConfig.battle = skipped ? 2 : battleSpeed;
    this.setRitual(true);
    await this.talk.flush();
    tweenConfig.battle = 1; // 결과 대전 화면은 배속과 상관없이 같은 길이 (누르면 빨리 넘어간다)
    await this.endLines(end);

    const res = r.applyResult(end);
    await wait(150);
    const last = res.over || res.victory; // 런이 끝나면 승패음은 결과 화면이 한 번만 낸다
    if (res.win) { if (!last) sfx.victory(); await showBanner(this.overlay, '승리!', { color: 0x8a6414, sub: `${end.rounds}라운드, 생존 ${end.survivors.A}`, hold: 600 }); }
    else if (end.winner === 'B') {
      if (!last) sfx.defeat();
      await showBanner(this.overlay, '패배', { color: 0x3a1020, sub: `남은 적 ${end.survivors.B} → 하트 -${res.heartsLost}`, hold: 700 });
      await this.hud.loseHearts(r.hearts + res.heartsLost, r.hearts);
    } else { sfx.drawGame(); await showBanner(this.overlay, '무승부', { color: 0x3a3050, sub: '하트 손실 없음', hold: 800 }); }

    this.battleBar.visible = false;
    this.status.visible = false;
    this.hud.setHelpEnabled(true);
    if (last) {
      saveRecord(r, res.victory);
      return this.mgr.go('end', { run: r, victory: res.victory });
    }
    playBgm('prep');
    // 보상 화면 전에 보드를 전투 전 상태(내 카드 원본)로 되돌린다
    const rivalTitle = PRINCESS_BY_ID[r.rival.princessId].title;
    const rewardPool = r.rival.pool;
    const rivalId = r.rival.princessId;
    await this.cleanupBattle();
    if (res.assistant) {
      const p = PRINCESS_BY_ID[res.assistant];
      sfx.chime();
      await showBanner(this.overlay, '보조 공주 합류', { color: C.wine, sub: `${p.title} ${p.nameKo}의 카드가 풀에 들어와요`, hold: 1300 });
    }
    if (res.stolen.length) toast(this.overlay, `영구 포섭! ${res.stolen.length}장이 손패로`, 1000);
    if (res.rewards) {
      this.setRitual(false);
      const id = await chooseCard(this.overlay, r.defs, res.rewards, {
        title: '운명의 카드', sub: `${rivalTitle}의 카드 한 장을 포섭하세요`, faceDown: true,
        reroll: this.rerollOpts(() => rewardPool),
      });
      r.takeReward(id);
      await this.flyToDeck(id);
      toast(this.overlay, `${r.defs[id]?.nameKo ?? '카드'} — 손패와 풀에 추가`, 1400);
    }
    if (res.regalia) await this.pickRegalia(res.regalia === 'rebellion', rivalId);
    saveRecord(r);
    await this.nextDay();
  }

  /** 집권 모드 승리 보상: 레갈리아 (반란을 진압하면 왕관의 보물) */
  async pickRegalia(rebellion, rivalId) {
    const r = this.run;
    this.setRitual(false);
    const op = await chooseOption(this.overlay, rebellion ? r.rebellionRewards(rivalId) : r.regaliaChoices(), rebellion
      ? { title: '반란 진압', sub: '왕관의 보물을 하나 고르세요' }
      : { title: '레갈리아', sub: '여왕의 권능을 하나 고르세요' });
    r.takeRegalia(op);
    toast(this.overlay, `${op.name} 획득`, 1000);
    this.hud.refresh();
    this.refreshBoard();
  }

  async flyToDeck(id) {
    const s = new Sprite(getOval(`card:${id}`));
    s.anchor.set(0.5); s.width = 160; s.height = 185; s.position.set(540, V.overlay.y + 880 * V.overlay.scale);
    this.fxLayer.addChild(s);
    sfx.whoosh();
    await tweenTo(s, { x: DECK.x, y: DECK.y, width: 40, height: 46, alpha: 0.4 }, 420, ease.inCubic);
    s.destroy();
    this.fx.burst(DECK.x, DECK.y, { n: 10, tex: 'spark', colors: [C.goldLight], speed: 200, g: 0, life: 0.5, scale: 0.5 });
    this.deckText.text = `풀 ${this.run.pool.length}`;
  }

  async cleanupBattle() {
    // 적 퇴장, 내 보드 복구(전투는 복사본으로 진행)
    const enemies = [...this.board.views.enemy.values()];
    await Promise.all(enemies.map((v) => tweenTo(v, { alpha: 0, y: v.y - 60 }, 240)));
    this.board.clearSide('enemy');
    tweenTo(this.enemyHeader, { alpha: 0 }, 200).then(() => { this.enemyHeader.alpha = 1; this.enemyHeader.visible = false; });
    this.board.clearSide('player');
    this.run.rival = null;
    this.refreshBoard();
    this.status.alpha = 1;
    this.status.visible = false;
    this.handView.away = false;
    await Promise.all([
      ...[...this.board.views.player.values()].map((v) => { v.alpha = 0; return tweenTo(v, { alpha: 1 }, 260); }),
      tweenTo(this.handView, { y: LAYOUT.hand.y }, 300, ease.outCubic),
      tweenTo(this.discardZone, { alpha: 1 }, 200),
      tweenTo(this.deck, { alpha: 1 }, 200),
    ]);
  }

  /** 전투 중 가끔 나오는 대사: 큰 한 방 / 자기 카드 변절 / 체력 바닥 (진영별 ~4초 간격 제한) */
  battleLines(ev, views) {
    const name = (k) => (k === 'A' ? 'player' : 'enemy');
    if (ev.type === 'attack' && !ev.blocked && ev.dmg >= 0.6 * Math.max(1, ev.maxHp) && Math.random() < 0.7) {
      const src = views.get(ev.src);
      if (src) this.sayMaybe(name(src.side), 'bigHit');
    } else if (ev.type === 'defect') {
      this.sayMaybe(name(ev.toSide === 'A' ? 'B' : 'A'), 'defect');
    }
    if (this.hpStart) {
      for (const k of ['A', 'B']) {
        if (!this.lowSaid[k] && this.hpStart[k] > 0 && this.hpSum[k] < 0.3 * this.hpStart[k]) { this.lowSaid[k] = true; this.sayMaybe(name(k), 'lowHp'); }
      }
    }
  }

  /** 결과 대전 화면: 시작 때처럼 큰 초상, 이긴 쪽 대사 → 진 쪽 대사, 진 쪽은 회색 (무승부는 없음) */
  async endLines(end) {
    if (end.winner !== 'A' && end.winner !== 'B') return;
    const won = end.winner === 'A';
    await this.versus(this.run.rival, { me: won ? 'win' : 'lose', foe: won ? 'lose' : 'win', winner: won ? 'me' : 'foe' });
  }
}
