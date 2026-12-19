// 메인 게임 씬: 일차 시작 → (이벤트) → 도전장 → 준비(손패 1장 남기기) → 전투 → 보상 → 다음 날
import { Container, Graphics, Sprite } from 'pixi.js';
import { ClockDial } from '../view/ClockDial.js';
import { getTexture, getOval } from '../assets/AssetLoader.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { EVENT_INFO } from '../data/events.js';
import { Run, FINAL_DAY } from '../logic/run.js';
import { buildSide, starsOf, isTurret } from '../logic/stats.js';
import { unlock } from '../platform/achievements.js';
import { sfx } from '../core/sfx.js';
import { storage } from '../core/storage.js';
import { getBattleSpeed, setBattleSpeed, onBattleSpeedChange } from '../core/prefs.js';
import { format } from '../core/bignum.js';
import { C } from '../view/theme.js';
import { makeText, makePanel, makeButton, makeRibbon, makeCameo, darkPlate, icon, toast, fitText } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { Hud } from '../view/Hud.js';
import { BoardView, slotPos, LAYOUT, setupBoardLayout } from '../view/BoardView.js';
import { STAGE, pick, coverBg, onView, edge } from '../view/layout.js';
import { HandView } from '../view/HandView.js';
import { CombatPlayer, SecondHand } from '../view/CombatPlayer.js';
import { showInspect, showBanner, chooseCard, chooseOption, showShop, showClock, modal } from '../view/overlays.js';
import { tween, tweenTo, tweenConfig, wait, ease } from '../view/tween.js';
import { showTutorial, tutorialHidden, once } from '../view/Tutorial.js';
import { openSettings } from '../view/Settings.js';
import { Dialogue } from '../view/SpeechBubble.js';
import { pickLine } from '../data/lines.js';

// 방향별 배치 표 (스테이지 좌표). 세로 값은 기존 리터럴과 동일. 가로는 1920x1080: 좌 패널(상대) · 중앙 보드 · 하단 손패 · 우 패널(저울/덱/버리기/전투 버튼)
const BOTTOM_Y = 1806;
const L_PORTRAIT = {
  discard: { x: 150, y: BOTTOM_Y, w: 240, h: 150 },
  deck: { x: 950, y: BOTTOM_Y },
  status: { x: 540, y: 1318, size: 36, fit: 480 },
  hint: { x: 540, y: BOTTOM_Y, wrap: 520 },
  swap: { x: 330, y: 1352, w: 640, cancelX: 880, cancelY: 1352, cancelW: 240, size: 36 },
  round: { x: 540, y: 1560 },
  speed: { x: 330, y: BOTTOM_Y, w: 220, h: 110 },
  skip: { x: 720, y: BOTTOM_Y, w: 300, h: 110 },
  speedLabel: { x: 330, y: BOTTOM_Y - 82 },
  scaleA: { x: 90, y: 1400 }, scaleB: { x: 990, y: 1400 }, scaleTitle: { x: 540, y: 1400 },
  bar: { x0: 90, w: 900, y: 1446 },
  talkEnemy: { x: 142, y: 176 }, talkPlayer: { x: 96, y: 150 }, // 내 대사는 HUD 띠 아래
  cameoB: { x: 70, y: 176 },
  castY: 1330, headerSlide: 1080,
  mid: { x: 540, y: 900 },
};
const L_LANDSCAPE = {
  discard: { x: 1700, y: 930, w: 260, h: 190 }, // 손패와 같은 높이, 우측
  deck: { x: 1700, y: 290 },
  status: { x: 960, y: 785, size: 34, fit: 480, inline: true },
  hint: { x: 1700, y: 740, wrap: 380 },
  swap: { x: 1700, y: 720, w: 400, cancelX: 1700, cancelY: 830, cancelW: 240, size: 32 },
  round: { x: 1700, y: 350 },
  speed: { x: 1700, y: 530, w: 300, h: 100 },
  skip: { x: 1700, y: 660, w: 300, h: 100 },
  speedLabel: { x: 1700, y: 462 },
  scaleA: { x: 1510, y: 222 }, scaleB: { x: 1890, y: 222 }, scaleTitle: { x: 1700, y: 178 },
  bar: { x0: 1512, w: 376, y: 268 },
  talkEnemy: { x: 302, y: 300 }, talkPlayer: { x: 96, y: 150 }, // 꼬리 끝 = 대사 레이어 카메오 오른쪽
  cameoB: { x: 220, y: 300 },
  castY: 800, headerSlide: 520,
  mid: { x: 960, y: 450 },
  board: { top: 128, bottom: 792, left: 440, right: 1480 }, // 보드(세로 좌표 228..bottom, 진영 띠 폭)가 들어갈 스테이지 영역
};
let L = L_PORTRAIT;
let DISCARD = L.discard;
let DECK = L.deck;
const RUSH = 5; // 아침 연출 탭 빨리감기 배속

/** 배속을 매 프레임 따르는 대기 (빨리감기 중 남은 대기도 바로 줄어든다) */
const introWait = (ms) => tween(ms, () => {}, ease.linear);

/** ?seed=123 : 런 시드 고정 (버그 재현·e2e 기준 스크린샷용) */
function urlSeed() {
  const v = new URLSearchParams(globalThis.location?.search ?? '').get('seed');
  return v != null && /^\d+$/.test(v) ? Number(v) : null;
}

export class RunScene {
  constructor(mgr) {
    L = pick(L_PORTRAIT, L_LANDSCAPE);
    DISCARD = { ...L.discard }; DECK = { ...L.deck }; // 가로: 우측 패널이 창 오른쪽 끝을 따라가므로 x 가 바뀐다
    setupBoardLayout();
    this.mgr = mgr;
    this.container = new Container();
    this.phase = 'init';
    this.incoming = new Set(); // 손패로 날아오는 중인 카드 uid (중복 추가 방지)
  }

  async enter({ princessId, run, resume = false } = {}) {
    this.run = run ?? new Run({ princessId, cards: this.mgr.data.cards, seed: urlSeed() ?? ((Math.random() * 1e9) | 0) });
    this.build();
    if (resume) return this.resumePrep();
    this.refreshBoard();
    this.syncHand(false);
    await this.nextDay();
  }

  /** 가로↔세로 재구성 가능한 시점: 준비 단계이고 대기 중인 선택(발견·되감기)이 없을 때 */
  canRelayout() {
    const r = this.run;
    return !this.dead && this.phase === 'prep' && !r?.pendingDiscover && !r?.pendingRewind && !this.handView?.cards?.some((v) => v.dragging);
  }

  /** 방향 전환으로 다시 만든 화면: 연출 없이 준비 단계 그대로 복원 (하루를 넘기지 않는다) */
  resumePrep() {
    const r = this.run;
    this.hud.refresh();
    this.refreshBoard();
    if (r.rival) {
      this.setEnemyHeader(r.rival);
      this.board.sync('enemy', r.rival.board, r.defs, this.statMaps().B);
    }
    this.syncHand(false);
    this.enterPrep();
  }

  /** 씬 종료: dead 를 세워 아직 진행 중인 비동기 흐름(전투·아침 연출·카드 연출)이 await 뒤에 조용히 멈추게 한다 */
  exit() { this.dead = true; this.offSpeed?.(); this.fx?.destroy(); tweenConfig.battle = 1; this.talk?.finishTyping(false); }

  // ---- 화면 구성 ------------------------------------------------------------

  build() {
    const c = this.container;
    const bg = new Sprite(getTexture('ui:bg'));
    if (STAGE.landscape) coverBg(bg);
    c.addChild(bg);
    this.world = new Container();
    this.ui = new Container();
    this.fxLayer = new Container();
    this.bubbleLayer = new Container();
    this.talkLayer = new Container(); // 가로: 공주 대사 전용 최상단 레이어 (어둠막 + 화자 카메오 + 말풍선)
    this.dragLayer = new Container();
    this.overlay = new Container();
    this.fxTop = new Container(); // 변환 없는 스테이지 좌표 효과 (전체 화면 번쩍임 · 덱으로 날아가는 카드)
    // 가로 외곽 앵커: 좌 패널(도전자)은 창 왼쪽 끝, 우 패널(덱·버리기·안내·전투 컨트롤)은 오른쪽 끝을 따른다. 보드·손패는 정중앙
    this.leftDock = new Container();
    this.rightDock = new Container();
    this.ui.addChild(this.leftDock, this.rightDock);
    this.talkAnchors = { enemy: { ...L.talkEnemy }, player: { ...L.talkPlayer } };
    // 보드 변환: 세로 좌표로 저작된 world/fxLayer 를 가로 스테이지 중앙에 축소 배치 (세로는 항등)
    this.bt = { x: 0, y: 0, s: 1 };
    if (STAGE.landscape) {
      const h = LAYOUT.bottom - 228, avail = L.board.bottom - L.board.top;
      const s = Math.min(avail / h, (L.board.right - L.board.left) / LAYOUT.zoneW);
      this.bt = { s, x: STAGE.w / 2 - 540 * s, y: L.board.top + (avail - h * s) / 2 - 228 * s };
      for (const k of [this.world, this.fxLayer]) { k.scale.set(s); k.position.set(this.bt.x, this.bt.y); }
    }
    // 아침 연출 동안만 켜지는 전체 화면 탭 막: 누르면 남은 연출을 빨리감기 (아래 카드/보드로 탭이 새지 않음)
    this.rushHit = new Graphics().rect(-4000, -4000, 10000, 10000).fill({ color: 0xffffff, alpha: 0.001 });
    this.rushHit.eventMode = 'static';
    this.rushHit.visible = false;
    this.rushHit.on('pointerdown', () => this.rush());
    c.addChild(this.world, this.ui, this.fxLayer, this.fxTop, this.bubbleLayer, this.dragLayer, this.talkLayer, this.overlay, this.rushHit);
    this.fx = new Fx(this.fxLayer, this.world, { topLayer: STAGE.landscape ? this.fxTop : this.fxLayer, textBoost: STAGE.landscape ? 0.9 / this.bt.s : 1 });
    // 말풍선 꼬리 끝 = 각 초상 카메오 오른쪽 (적: 도전장 헤더, 나: 상단 HUD)
    if (STAGE.landscape) {
      this.talkDim = new Graphics().rect(-4000, -4000, 10000, 10000).fill({ color: 0x000000, alpha: 1 }); // 넓어진 가시 영역까지 덮는다
      this.talkDim.alpha = 0; this.talkDim.eventMode = 'none';
      const pc = makeCameo(`portrait:${this.run.princess.id}`, 40);
      pc.position.set(66, 62);
      this.talkCams = { player: pc, enemy: null };
      this.talkCamLayer = new Container(); this.talkCamLayer.eventMode = 'none';
      pc.alpha = 0; pc.eventMode = 'none';
      this.talkCamLayer.addChild(pc);
      this.talkBubbles = new Container();
      this.talkLayer.addChild(this.talkCamLayer, this.talkBubbles);
      c.addChildAt(this.talkDim, c.getChildIndex(this.ui)); // 막은 UI 아래: 배속·건너뛰기 버튼이 덮이지 않는다
      this.talkCount = { player: 0, enemy: 0 };
      this.talkTok = new WeakMap();
      const fade = (obj, to, ms) => {
        const tok = (this.talkTok.get(obj) || 0) + 1;
        this.talkTok.set(obj, tok);
        const from = obj.alpha;
        tween(ms, (_t, e) => { if (obj.destroyed || this.talkTok.get(obj) !== tok) return; obj.alpha = from + (to - from) * e; }, ease.linear);
      };
      this.talk = new Dialogue(this.talkBubbles, this.talkAnchors, {
        onActive: (side, on) => {
          if (this.dead) return;
          this.talkCount[side] += on ? 1 : -1;
          if (side === 'enemy' && on && this.run.rival) {
            const rv = this.run.rival, key = `${rv.princessId}:${!!rv.boss}`;
            if (!this.talkCams.enemy || this.talkCams.enemyKey !== key) {
              this.talkCams.enemy?.destroy({ children: true });
              const ec = makeCameo(`portrait:${rv.princessId}`, 60, rv.boss ? C.goldLight : C.gold);
              ec.position.set(220 + edge().left, L.cameoB.y); ec.alpha = 0; ec.eventMode = 'none';
              this.talkCamLayer.addChild(ec);
              this.talkCams.enemy = ec; this.talkCams.enemyKey = key;
            }
          }
          const cam = this.talkCams[side];
          if (cam) fade(cam, this.talkCount[side] > 0 ? 1 : 0, 160);
          fade(this.talkDim, this.talkCount.player + this.talkCount.enemy > 0 ? 0.3 : 0, 180);
        },
      });
    } else {
      this.talk = new Dialogue(this.bubbleLayer, this.talkAnchors);
    }

    // 전투선: 금박 장식선 + 초침 시계
    const line = new Graphics();
    const y = LAYOUT.lineY;
    line.rect(LAYOUT.zoneX + 20, y - 1, LAYOUT.zoneW - 40, 2).fill({ color: C.gold, alpha: 0.7 });
    for (const d of [-1, 1]) {
      line.moveTo(540 + d * 60, y).bezierCurveTo(540 + d * 140, y - 26, 540 + d * 200, y + 22, 540 + d * 280, y).stroke({ color: C.gold, width: 2, alpha: 0.8 });
      line.circle(540 + d * 300, y, 5).fill({ color: C.gold });
    }
    // 진영 띠 (적: 와인, 나: 미드나잇)
    const zones = new Graphics()
      .roundRect(LAYOUT.zoneX, LAYOUT.zoneE[0], LAYOUT.zoneW, LAYOUT.zoneE[1], 30).fill({ color: C.enemy, alpha: 0.07 })
      .roundRect(LAYOUT.zoneX, LAYOUT.zoneP[0], LAYOUT.zoneW, LAYOUT.zoneP[1], 30).fill({ color: 0x5a4ab0, alpha: 0.07 });
    this.board = new BoardView();
    this.hand2 = new SecondHand();
    this.world.addChild(zones, line, this.board, this.hand2);
    this.buildEnemyHeader();

    // 보드 탭 영역 (슬롯 탭 배치 / 카드 확대)
    const hit = STAGE.landscape
      ? new Graphics().rect(-1100, 228, 3300, LAYOUT.bottom - 228 + 20).fill({ color: 0xffffff, alpha: 0.001 })
      : new Graphics().rect(0, 228, 1080, 1090).fill({ color: 0xffffff, alpha: 0.001 });
    hit.eventMode = 'static';
    hit.on('pointertap', (e) => this.onBoardTap(this.toStage(e.global)));
    this.world.addChildAt(hit, 0);

    this.hud = new Hud(this.run, this.fx, { onHelp: () => this.openHelp(), onSettings: () => this.openSettingsModal(), toFx: (p) => this.bp(p) });
    this.ui.addChild(this.hud);
    this.buildBottom();
    if (STAGE.landscape) onView(() => { if (!this.dead) this.relayoutDocks(); });
  }

  /** 가시 영역이 바뀌면 좌·우 패널과 그에 딸린 좌표(덱·버리기 위치, 말풍선 꼬리)를 가장자리로 옮긴다 */
  relayoutDocks() {
    const e = edge();
    this.leftDock.x = e.left;
    this.rightDock.x = e.right;
    DECK.x = L.deck.x + e.right;
    DISCARD.x = L.discard.x + e.right;
    this.talkAnchors.enemy.x = L.talkEnemy.x + e.left;
    this.talkAnchors.player.x = L.talkPlayer.x + e.left;
    this.talkAnchors.player.y = L.talkPlayer.y + e.top; // 내 대사 꼬리는 HUD 띠 아래(하트를 가리지 않게)
    // 대사 레이어 카메오: HUD 카메오·좌 패널 초상 자리와 겹치도록
    this.talkCams?.player?.position.set(66 + e.left, 62 + e.top);
    if (this.talkCams?.enemy && !this.talkCams.enemy.destroyed) this.talkCams.enemy.x = 220 + e.left;
  }

  buildEnemyHeader() {
    const h = (this.enemyHeader = new Container());
    (STAGE.landscape ? this.leftDock : this.world).addChild(h); // 가로: 좌 패널(스테이지 좌표, 왼쪽 끝 앵커)에 둔다
    h.visible = false;
  }

  setEnemyHeader(rival) {
    const p = PRINCESS_BY_ID[rival.princessId];
    const h = this.enemyHeader;
    h.removeChildren().forEach((o) => o.destroy({ children: true }));
    if (STAGE.landscape) return this.setEnemyHeaderLandscape(rival, p, h);
    // 판 높이 124: 상단 140 (HUD 하단 124 에서 16 띄움), 중심 202
    const plate = darkPlate(1040, 124, 26, 0.6);
    plate.position.set(540, 202);
    const cam = makeCameo(`portrait:${p.id}`, 38, rival.boss ? C.goldLight : C.gold);
    cam.position.set(70, 202);
    this.enemyCameo = cam;
    const rib = makeRibbon(`${p.title} ${p.nameKo}`, { width: 460, height: 52, size: 28, color: rival.boss ? 0x1b1f4a : C.wine });
    rib.position.set(390, 150);
    const pas = makeText(`패시브: ${p.passiveText}`, { size: 28, fill: C.cream, anchor: [0, 0.5] });
    pas.position.set(132, 222);
    const tag = makeText(rival.boss ? '대관식 무도회' : `도전장 ${this.run.day}일차`, { size: 26, bold: true, fill: rival.boss ? C.goldLight : C.rose, anchor: [1, 0.5] });
    tag.position.set(1040, 160);
    h.addChild(plate, cam, rib, pas, tag);
    h.visible = true;
  }

  /** 가로: 좌 패널에 세로로 쌓은 도전자 헤더 (도전장 태그 · 초상 · 이름 리본 · 패시브) */
  setEnemyHeaderLandscape(rival, p, h) {
    const cx = 220;
    const plate = darkPlate(420, 390, 26, 0.6);
    plate.position.set(cx, 350);
    const tag = makeText(rival.boss ? '대관식 무도회' : `도전장 ${this.run.day}일차`, { size: 26, bold: true, fill: rival.boss ? C.goldLight : C.rose });
    tag.position.set(cx, 182);
    const cam = makeCameo(`portrait:${p.id}`, 60, rival.boss ? C.goldLight : C.gold);
    cam.position.set(cx, L.cameoB.y);
    this.enemyCameo = cam;
    const rib = makeRibbon(`${p.title} ${p.nameKo}`, { width: 330, height: 52, size: 26, color: rival.boss ? 0x1b1f4a : C.wine });
    rib.position.set(cx, 418);
    const pas = makeText(`패시브: ${p.passiveText}`, { size: 21, fill: C.cream, wrap: 370, lineHeight: 28, anchor: [0.5, 0] });
    pas.position.set(cx, 462);
    h.addChild(plate, tag, cam, rib, pas);
    h.visible = true;
  }

  buildBottom() {
    const ui = this.ui;
    // 버리기 존
    const dz = (this.discardZone = new Container());
    dz.position.set(DISCARD.x, DISCARD.y);
    this.discardGlow = new Graphics().roundRect(-DISCARD.w / 2 - 10, -DISCARD.h / 2 - 10, DISCARD.w + 20, DISCARD.h + 20, 30).fill({ color: C.goldLight, alpha: 0.35 });
    this.discardGlow.visible = false;
    const di = icon('coin', 40); di.position.set(-60, -18);
    const dt = makeText('+1', { size: 34, bold: true, fill: C.goldLight }); dt.position.set(-8, -18);
    const dl = makeText('버리기', { size: 30, bold: true, fill: C.cream }); dl.y = 32;
    dz.addChild(this.discardGlow, darkPlate(DISCARD.w, DISCARD.h, 28, 0.85), di, dt, dl);
    dz.eventMode = 'static'; dz.cursor = 'pointer';
    dz.on('pointertap', () => this.onDiscardTap());
    // 카드 풀(덱)
    const dk = (this.deck = new Container());
    dk.position.set(DECK.x, DECK.y);
    for (let k = 2; k >= 0; k--) {
      const b = new Sprite(getTexture('frame:back'));
      b.anchor.set(0.5); b.width = 104; b.height = 141; b.position.set(k * 4, -k * 4);
      dk.addChild(b);
    }
    this.deckText = makeText('', { size: 24, bold: true, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 5 });
    this.deckText.y = 88;
    dk.addChild(this.deckText);
    dk.eventMode = 'static';
    dk.on('pointertap', () => toast(this.overlay, `카드 풀 ${this.run.pool.length}장, 같은 카드는 겹쳐 레벨업`));

    // 하단 안내판 (전투는 손패가 1장이 되면 자동 시작 — 버튼 없음)
    const sbar = (this.status = new Container());
    sbar.position.set(L.status.x, L.status.y);
    // 테두리 없는 텍스트 라벨 + 남은 장수 점 (버튼처럼 보이지 않게)
    this.statusText = makeText('', { size: L.status.size, bold: true, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 6 });
    this.statusDots = makeText('', { size: L.status.size - 4, bold: true, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 5 });
    this.statusText.y = -22; this.statusDots.y = 24;
    sbar.addChild(this.statusText, this.statusDots);
    this.hint = makeText('카드를 끌어 슬롯에 놓거나 버려요, 길게 누르면 확대', { size: 24, fill: C.cream, wrap: L.hint.wrap || undefined });
    this.hint.position.set(L.hint.x, L.hint.y);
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
    const dock = STAGE.landscape ? this.rightDock : ui; // 가로: 우 패널은 오른쪽 끝 앵커
    dock.addChild(dz, dk, this.status, this.hint);
    ui.addChild(this.handView);

    // 운명 뒤바꾸기 대상 지정 바: 안내 문구 + 취소 (손패 위, 내 후열 아래 띠)
    const sw = (this.swapBar = new Container());
    this.swapPrompt = makeText('', { size: L.swap.size, bold: true, fill: C.goldLight });
    this.swapPrompt.position.set(L.swap.x, L.swap.y);
    const swCancel = makeButton('취소', { width: L.swap.cancelW, height: 84, size: 34, onTap: () => this.cancelSwap() });
    swCancel.position.set(L.swap.cancelX, L.swap.cancelY);
    const swPlate = darkPlate(L.swap.w, 84, 40, 0.92);
    swPlate.position.set(L.swap.x, L.swap.y);
    sw.addChild(swPlate, this.swapPrompt, swCancel);
    sw.visible = false;
    dock.addChild(sw);

    // 전투 컨트롤
    const bb = (this.battleBar = new Container());
    this.roundText = makeText('', { size: 52, bold: true, fill: C.goldLight, title: false });
    this.roundText.position.set(L.round.x, L.round.y);
    this.speedBtn = makeButton(`×${getBattleSpeed()}`, { width: L.speed.w, height: L.speed.h, size: 44, onTap: () => this.cycleSpeed() });
    this.speedBtn.position.set(L.speed.x, L.speed.y);
    // 배속은 prefs 가 보관: 버튼 탭·설정 메뉴 어느 쪽으로 바꿔도 라벨과 (전투 중이면) 재생 배속이 따라간다
    this.offSpeed?.();
    this.offSpeed = onBattleSpeedChange((v) => {
      this.speedBtn.setLabel(`×${v}`);
      if (this.player && !this.player.skip) tweenConfig.battle = v;
    });
    this.skipBtn = makeButton('건너뛰기', { width: L.skip.w, height: L.skip.h, size: 38, onTap: () => this.skipBattle() });
    this.skipBtn.position.set(L.skip.x, L.skip.y);
    const sl = makeText('전투 배속', { size: 24, fill: C.cream }); sl.position.set(L.speedLabel.x, L.speedLabel.y);
    // 운명의 저울: 양 진영 HP 합 비율
    this.balance = new Graphics();
    this.scaleA = makeText('', { size: 28, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.scaleB = makeText('', { size: 28, bold: true, fill: 0xff9ab0, anchor: [1, 0.5] });
    this.scaleA.position.set(L.scaleA.x, L.scaleA.y); this.scaleB.position.set(L.scaleB.x, L.scaleB.y);
    const st = makeText('운명의 저울', { size: 24, fill: C.cream }); st.position.set(L.scaleTitle.x, L.scaleTitle.y);
    bb.addChild(this.roundText, this.speedBtn, this.skipBtn, sl, this.balance, this.scaleA, this.scaleB, st);
    bb.visible = false;
    dock.addChild(bb);
  }

  toStage(g) { return this.container.toLocal(g); }

  // 좌표계 변환: 스테이지 ↔ 보드(세로 저작 좌표, world·fxLayer 가 공유). 세로에서는 항등
  /** 스테이지 → 보드/효과 레이어 */
  bp(p) { const t = this.bt; return t.s === 1 && !t.x && !t.y ? p : { x: (p.x - t.x) / t.s, y: (p.y - t.y) / t.s }; }
  /** 보드 → 스테이지 (scale 이 있으면 보드 배율을 곱해 함께 돌려준다) */
  bs(p) {
    const t = this.bt;
    if (t.s === 1 && !t.x && !t.y) return p;
    const o = { x: p.x * t.s + t.x, y: p.y * t.s + t.y };
    if (p.scale != null) o.scale = p.scale * t.s;
    return o;
  }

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
    const fresh = this.run.hand.filter((c) => !have.has(c.uid) && !this.incoming.has(c.uid));
    for (const c of fresh) this.incoming.add(c.uid);
    for (const card of fresh) {
      if (this.dead) return;
      this.incoming.delete(card.uid);
      if (!this.run.hand.includes(card)) continue; // 기다리는 사이 손패에서 빠진 카드
      this.handView.add(card, this.run.defs[card.defId], animate ? from : null);
      if (animate) { sfx.draw(); this.handView.layout(300); await wait(110); }
    }
    if (!this.dead) await this.handView.layout(animate ? 300 : 0);
  }

  updatePrep() {
    const r = this.run;
    const left = r.hand.length - 1;
    this.status.visible = true;
    this.statusText.text = '버리기';
    const dots = r.ready ? '' : Array(Math.max(0, left)).fill('●').join(' ');
    if (L.status.inline) { this.statusText.text = dots ? `버리기   ${dots}` : '버리기'; this.statusDots.text = ''; } else this.statusDots.text = dots;
    fitText(this.statusText, L.status.fit);
    this.hud.setGold(r.gold);
  }

  // ---- 하루 흐름 ----------------------------------------------------------------

  async nextDay() {
    this.phase = 'dawn';
    this.handView.enabled = false;
    this.status.visible = false;
    this.rushing = false;
    this.setIntro(true);
    const r = this.run;
    const goldBefore = r.gold;
    const { income, event } = r.startDay();
    this.hud.refresh();
    this.hud.setGold(goldBefore, false);
    const boss = r.day === FINAL_DAY;
    await showClock(this.overlay, Math.min(r.day, FINAL_DAY), {
      title: boss ? '자정, 대관식 무도회' : `${r.day}일차`,
      sub: boss ? '열두 번째 종이 울린다' : r.day > FINAL_DAY ? `엔들리스 ${r.day - FINAL_DAY}일째` : `대관식까지 ${FINAL_DAY - r.day}일`,
      onTick: () => sfx.tick(),
    });
    if (this.dead) return;
    this.hud.refresh();
    this.hud.setGold(goldBefore, false);
    // 골드 수입
    this.fx.floatText(540, 300, `+${income} 골드`, { color: C.goldLight, size: 44 });
    sfx.coin();
    await this.fx.coins({ x: 540, y: 340 }, this.bp(this.hud.goldPos()), Math.min(8, income), () => sfx.coin());
    if (this.dead) return;
    this.hud.setGold(r.gold);
    await this.syncHand(true);
    if (this.dead) return;
    if (event) { this.setIntro(false); await this.runEvent(event); if (this.dead) return; this.setIntro(true); } // 이벤트 선택은 보통 속도로
    await this.challenge();
    if (this.dead) return;
    this.rushing = false;
    this.setIntro(false);
    this.enterPrep();
    // 도움말 자동 표시는 처음 플레이하는 1일차에 한 번만 (? 버튼으로는 언제든)
    if (r.day === 1 && !tutorialHidden() && once('tutorialAuto')) await this.openHelp(true);
    if (this.dead) return;
    await this.maybeAutoBattle(); // 손패가 처음부터 1장 이하면 바로 전투
  }

  /** 아침 연출 구간 on/off: 켜져 있는 동안 탭하면 빨리감기, 끄면 원래 속도 */
  setIntro(on) {
    this.introOn = on;
    this.rushHit.visible = on && !this.exitAsking; // 타이틀 복귀 확인 창이 떠 있으면 탭 막을 치우지 않는다(창 위를 덮음)
    const fast = on && this.rushing;
    tweenConfig.battle = fast ? RUSH : 1; // 전투 밖에서는 battle 배수가 1 이므로 빨리감기에 빌려 쓴다
    this.talk.finishTyping(fast);
  }

  rush() {
    if (this.rushing || !this.rushHit.visible) return;
    this.rushing = true;
    this.setIntro(true);
  }

  /** 안드로이드 뒤로가기(모달이 없을 때): 타이틀 복귀 확인 창. 항상 처리됨(true) */
  onBack() {
    if (this.exitAsking) return true;
    this.exitAsking = true;
    this.rushHit.visible = false; // 아침 연출 중이어도 확인 창이 탭을 받도록 빨리감기 막을 잠시 치운다
    const done = () => { this.exitAsking = false; if (!this.dead) this.rushHit.visible = !!this.introOn; };
    const m = modal(this.overlay, { dim: 0.85, backClose: () => { m.close(); done(); } });
    const cx = STAGE.w / 2, cy = pick(940, 540);
    const panel = makePanel(820, 560);
    panel.position.set(cx, cy);
    const t = makeText('타이틀로 돌아갈까요?', { size: 54, bold: true, fill: C.ink });
    t.position.set(cx, cy - 130);
    const sub = makeText('진행 중인 판은 저장되지 않아요.', { size: 36, fill: C.ink });
    sub.position.set(cx, cy - 30);
    const no = makeButton('아니오', { width: 320, height: 112, size: 42, dark: true, onTap: () => { m.close(); done(); } });
    const yes = makeButton('예', { width: 320, height: 112, size: 42, onTap: () => { m.close(); this.dead = true; this.mgr.go('title'); } });
    no.position.set(cx - 190, cy + 150); yes.position.set(cx + 190, cy + 150);
    m.addChild(panel, t, sub, no, yes);
    return true;
  }

  /** 도움말 모달 (전투 중에는 열지 않음) */
  async openHelp(auto = false) {
    if (this.phase === 'battle' || this.phase === 'starting' || this.helpOpen) return;
    this.helpOpen = true;
    await showTutorial(this.overlay, { cards: this.run.cards, auto });
    this.helpOpen = false;
    if (!this.dead) this.maybeAutoBattle();
  }

  /** 설정 모달: 열려 있는 동안은 자동 전투를 미루고, 닫히면 다시 확인 */
  async openSettingsModal() {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    await openSettings(this.overlay, { inRun: true });
    this.settingsOpen = false;
    if (!this.dead) this.maybeAutoBattle();
  }

  /** 처음 한 번만 보이는 안내 토스트 */
  hintOnce(key, text, y = 1300) { if (once(`hint.${key}`)) toast(this.overlay, text, y); }

  async runEvent(kind) {
    const r = this.run, info = EVENT_INFO[kind];
    if (kind === 'shop') {
      await showShop(this.overlay, r, { onBuy: () => this.hud.setGold(r.gold), onReroll: () => this.hud.setGold(r.gold) });
      await this.syncHand(true, STAGE.landscape ? L.mid : { x: 540, y: 900 });
    } else {
      const op = await chooseOption(this.overlay, r.eventChoices(kind), info);
      r.applyChoice(op);
      toast(this.overlay, `${op.name} — ${op.desc}`, 1000);
      this.hud.refresh();
    }
    this.refreshBoard();
  }

  /** 도전자 결정 연출: 큰 시계가 현재 일차를 보여준 뒤 바늘이 한 바퀴 돌아 도전자의 보석(보스는 왕관)에 멈춘다 */
  async spinClock(rival) {
    const r = this.run, p = PRINCESS_BY_ID[rival.princessId];
    const m = modal(this.overlay, { dim: 0.85 });
    const dial = new ClockDial(300);
    dial.position.set(STAGE.w / 2, pick(860, 555));
    dial.setDay(Math.min(r.day, FINAL_DAY));
    this.spunDial = dial; // 검증용
    const t = makeText('오늘의 도전자는…', { size: 60, bold: true, fill: C.goldLight });
    t.position.set(STAGE.w / 2, pick(410, 95));
    const s = makeText(' ', { size: 44, fill: C.cream });
    s.position.set(STAGE.w / 2, pick(1290, 1010));
    m.addChild(dial, t, s);
    await introWait(150);
    await dial.spinToRival(rival.boss ? -1 : rival.princessId, { laps: 1, ms: 800, onTick: () => sfx.tick() });
    sfx.chime();
    t.text = rival.boss ? '자정의 여왕' : p.nameKo;
    s.text = rival.boss ? '대관식 무도회' : p.title;
    await introWait(420);
    await m.close();
  }

  async challenge() {
    const r = this.run, rival = r.rival;
    await this.spinClock(rival);
    if (this.dead) return;
    this.setEnemyHeader(rival);
    const h = this.enemyHeader;
    h.x = -L.headerSlide;
    sfx.whoosh();
    await tweenTo(h, { x: 0 }, 380, ease.outCubic);
    if (this.dead) return;
    const p = PRINCESS_BY_ID[rival.princessId];
    showBanner(this.overlay, rival.boss ? '대관식 무도회' : '도전장', { sub: `${p.title} ${p.nameKo}`, color: rival.boss ? 0x1b1f4a : C.wine, hold: 600 });
    // 적 카드: 뒷면으로 떨어진 뒤 차례로 뒤집힘
    this.board.clearSide('enemy');
    const m = this.statMaps();
    this.board.sync('enemy', rival.board, r.defs, m.B, { faceUp: false });
    const views = [...this.board.views.enemy.values()];
    await Promise.all(views.map((v, k) => wait(k * 70).then(() => this.board.dropIn(v))));
    for (const v of views) { if (this.dead) return; sfx.flip(); v.flip(true, 220); await introWait(90); }
    await introWait(300);
    if (this.dead) return;
    // 인사: 적이 먼저, 잠시 뒤 내 공주가 답한다 (둘 다 끝날 때까지 대기)
    const a = this.say('enemy', 'intro', 1300);
    await introWait(900);
    if (this.dead) return;
    await Promise.all([a, this.say('player', 'intro', 1300)]);
  }

  /** 공주 대사 한 줄 (kind: intro/win/lose/bigHit/defect/lowHp) */
  lineOf(side, kind) {
    const me = this.run.princess.id, foe = this.run.rival?.princessId;
    // 상대별 전용 대사(자매 관계)를 위해 맞상대 id 전달
    return side === 'player' ? pickLine(me, kind, { vs: foe }) : pickLine(foe, kind, { vs: me });
  }
  say(side, kind, hold) { return this.talk.say(side, this.lineOf(side, kind), { hold }); }
  sayMaybe(side, kind) { this.talk.trigger(side, this.lineOf(side, kind), { hold: 1500 }); }


  enterPrep() {
    this.phase = 'prep';
    this.handView.enabled = true;
    this.hint.visible = this.run.day <= 3;
    this.updatePrep();
  }

  /** 손패가 1장이 되면(연출·모달이 모두 끝난 뒤) 자동으로 전투 시작 */
  async maybeAutoBattle() {
    // phase 가 'prep' → 'starting' 으로 동기적으로 바뀌므로 여기가 전투 시작의 유일한 관문(중복 시작 불가)
    if (this.dead || this.phase !== 'prep' || !this.run.ready || this.helpOpen || this.settingsOpen || this.run.pendingDiscover || this.run.pendingRewind) return;
    this.phase = 'starting';
    this.handView.enabled = false;
    this.handView.selected = null;
    this.board.highlight({});
    this.hint.visible = false;
    this.hintOnce('ready', '손패가 1장 남으면 전투가 시작돼요', 1240);
    sfx.tick();
    this.fx.flash(C.goldLight, 0.3, 350);
    setTimeout(() => sfx.tick(), 260 / tweenConfig.speed);
    await showBanner(this.overlay, '전투 개시', { hold: 300 });
    if (this.dead) return;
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
    this.discardGlow.visible = this.run.canSpend;
    sfx.draw();
  }

  onDragMove(v, p) {
    const s = this.board.slotAt(this.bp(p));
    const key = s ? s.row + s.i : null;
    if (key !== this.hoverKey) {
      this.hoverKey = key;
      const map = { ...this.valid };
      if (key && map[key]) map[key] = map[key] === 'replace' ? 'replace' : 'hover';
      this.board.highlight(map);
    }
    const overDiscard = Math.abs(p.x - DISCARD.x) < DISCARD.w / 2 + 20 && Math.abs(p.y - DISCARD.y) < DISCARD.h / 2 + 30;
    this.discardZone.scale.set(overDiscard ? 1.08 : 1);
  }

  onDrop(v, p) {
    this.board.highlight({});
    this.discardGlow.visible = false;
    this.discardZone.scale.set(1);
    if (this.phase !== 'prep') return false;
    if (Math.abs(p.x - DISCARD.x) < DISCARD.w / 2 + 20 && Math.abs(p.y - DISCARD.y) < DISCARD.h / 2 + 30) {
      if (!this.run.canSpend) { toast(this.overlay, '마지막 1장은 다음 날로 이월돼요'); return false; }
      this.doDiscard(v);
      return true;
    }
    const slot = this.board.slotAt(this.bp(p));
    if (this.needsNoTarget(v.card) && this.run.canSpend && (slot || p.y < L.castY)) return this.tryCast(v);
    if (slot && this.run.dropAction(v.card, slot)) { this.doPlay(v, slot); return true; }
    if (!this.run.canSpend) toast(this.overlay, '손패는 1장 남겨야 해요');
    return false;
  }

  onHandTap(v) {
    if (this.phase !== 'prep') return;
    sfx.click();
    this.handView.select(v);
    this.board.highlight(this.handView.selected ? this.validMap(v.card) : {});
    this.discardGlow.visible = !!this.handView.selected && this.run.canSpend;
    if (this.handView.selected && this.needsNoTarget(v.card)) toast(this.overlay, '보드를 눌러 주문 사용', 1300);
  }

  onBoardTap(p) {
    p = this.bp(p);
    if (this.phase === 'swap') return this.onSwapTap(p);
    const sel = this.handView.selected;
    if (this.phase === 'prep' && sel) {
      const slot = this.board.slotAt(p);
      if (this.needsNoTarget(sel.card) && this.run.canSpend) { this.tryCast(sel); return; }
      if (slot && this.run.dropAction(sel.card, slot)) return this.doPlay(sel, slot);
      this.handView.select(sel); // 선택 해제
      this.board.highlight({});
      this.discardGlow.visible = false;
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
    if (why) { sfx.click(); toast(this.overlay, why, 1300); return false; }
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
    this.discardGlow.visible = false;
    this.swapBar.visible = true;
    this.swapBar.alpha = 0;
    tweenTo(this.swapBar, { alpha: 1 }, 200);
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
      if (!st.pairs.some((q) => q.own.row === mine.row && q.own.i === mine.i)) return toast(this.overlay, '이 카드는 맞바꿀 수 있는 적 카드가 없어요', 1300);
      sfx.click();
      st.own = mine;
      this.setSwapStep(2);
      return;
    }
    const foe = this.board.slotAt(p, 'enemy');
    if (foe && r.rival.board[foe.row][foe.i]) {
      if (!st.own) return toast(this.overlay, '먼저 내 카드를 고르세요', 1300);
      if (!r.swapPlan(st.own, foe)) return toast(this.overlay, '후열이 가득 차서 건물을 놓을 수 없어요', 1300);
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
    // 주문 카드는 보드 중앙(전투선)에서 분홍 빛으로 사라진다
    sfx.chime();
    const sw = this.bs({ x: 540, y: LAYOUT.lineY + 130 }), k = this.bt.s;
    await tweenTo(v, { x: sw.x, y: sw.y, rotation: 0, 'scale.x': 0.7 * k, 'scale.y': 0.7 * k }, 240, ease.inCubic);
    const vp = this.bp(v);
    this.fx.ring(vp.x, vp.y, { color: C.rose, r1: 220 });
    this.fx.burst(vp.x, vp.y, { n: 20, tex: 'spark', colors: [C.rose, 0xffffff], speed: 360, g: 0, life: 0.7, scale: 0.6 });
    v.destroy({ children: true });
    await this.swapFx(res);
    if (this.dead) return;
    if (res.bonusGold) {
      this.fx.floatText(...this.goldFloat(), `+${res.bonusGold}`, { color: C.goldLight, size: 36 });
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
    // 카드 연출('play')·맞바꾸기('swap') 중에만 준비 단계로 복귀. 그 사이 전투가 시작됐거나 씬이 끝났으면 되살리지 않는다
    if (this.dead || (this.phase !== 'play' && this.phase !== 'swap')) return;
    this.phase = 'prep';
    this.syncHand(true, from); // 보충 카드는 뒤에서 날아오고, 입력은 바로 받는다 (손패 수는 run 기준)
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

  /** HUD 골드 옆에서 떠오르는 숫자의 효과 레이어 좌표 [x, y] */
  goldFloat() { const q = this.bp({ x: this.hud.goldPos().x + 60, y: 150 }); return [q.x, q.y]; }

  inspect(v) { if (this.helpOpen) return; sfx.flip(); showInspect(this.overlay, v.model); }

  /** 손패 뷰를 드래그 레이어(스테이지 좌표)로 옮김 */
  lift(v) {
    const g = v.getGlobalPosition();
    this.dragLayer.addChild(v);
    const p = this.toStage(g);
    v.position.set(p.x, p.y);
    const hs = this.handView.scale.x;
    if (hs !== 1) v.scale.set(v.scale.x * hs); // 손패 배율을 이어받아 점프 없이 이동
  }

  /** 버리기 존 탭: 선택한 카드를 버린다. 못 버리면 이유를 알려준다 */
  onDiscardTap() {
    if (this.phase !== 'prep' || !this.handView.enabled) return;
    const v = this.handView.selected;
    if (!v) { sfx.click(); toast(this.overlay, '카드를 골라 누르거나 여기로 끌어 버려요'); return; }
    if (!this.run.canSpend) { sfx.click(); toast(this.overlay, '마지막 1장은 다음 날로 이월돼요'); return; }
    this.doDiscard(v);
  }

  async doDiscard(v) {
    if (!this.run.discard(v.card.uid)) return;
    // 상태는 이미 확정 → 입력을 막지 않는다 (버리는 카드는 손패에서 빠져 연출만 남음)
    this.updatePrep();
    this.handView.remove(v);
    this.lift(v);
    this.board.highlight({});
    this.discardGlow.visible = false;
    this.handView.layout();
    await tweenTo(v, { x: DISCARD.x, y: DISCARD.y - 20, 'scale.x': 0.4, 'scale.y': 0.4, rotation: 0.5 }, 220, ease.inQuad);
    if (this.dead) return;
    const dp = this.bp({ x: DISCARD.x, y: DISCARD.y - 20 });
    this.fx.burst(dp.x, dp.y, { n: 14, colors: [0xffa040, C.goldLight, 0x803020], speed: 200, g: -300, life: 0.7, scale: 0.6 });
    v.destroy({ children: true });
    sfx.coin();
    const dq = this.bp({ x: DISCARD.x, y: DISCARD.y - 90 });
    this.fx.floatText(dq.x, dq.y, '+1', { color: C.goldLight, size: 44 });
    this.fx.coins(this.bp({ x: DISCARD.x, y: DISCARD.y - 30 }), this.bp(this.hud.goldPos()), 1).then(() => this.hud.setGold(this.run.gold));
    if (this.phase === 'prep') this.updatePrep();
    await this.maybeAutoBattle(); // 그 사이 다른 카드를 내는 중('play')이면 그쪽 finishPlay 가 대신 확인한다
  }

  async doPlay(v, ref) {
    const r = this.run;
    const res = r.play(v.card.uid, ref);
    if (!res) return;
    this.phase = 'play'; // 연출 중: 버리기 연출이 먼저 끝나도 전투를 시작하지 않는다 (finishPlay 가 'prep' 으로 되돌린 뒤 확인)
    this.handView.enabled = false;
    this.handView.remove(v);
    if (v.parent !== this.dragLayer) this.lift(v);
    this.board.highlight({});
    this.discardGlow.visible = false;
    this.handView.layout();
    const def = r.def(v.card);
    const target = ref ? slotPos('player', ref.row, ref.i) : { x: 540, y: 1050, scale: 1 };
    const tgt = this.bs(target); // 날아가는 카드(드래그 레이어)용 스테이지 좌표·배율

    if (res.action === 'place' || res.action === 'replace') {
      const old = ref && this.board.viewAt('player', ref.row, ref.i);
      await tweenTo(v, { x: tgt.x, y: tgt.y, rotation: 0, 'scale.x': tgt.scale, 'scale.y': tgt.scale }, 180, ease.inCubic);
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
      nv?.pulse(0.06, 200); // 착지 펄스는 기다리지 않는다
    } else if (res.action === 'match') {
      const tv = this.board.viewAt('player', ref.row, ref.i);
      await tweenTo(v, { x: tgt.x, y: tgt.y, rotation: 0, 'scale.x': tgt.scale * 0.8, 'scale.y': tgt.scale * 0.8 }, 200, ease.inCubic);
      v.destroy({ children: true });
      await this.levelUpFx(tv, res.slot, res.starUp);
    } else {
      await this.castFx(v, def, res, target, tgt);
    }
    if (res.bonusGold) {
      this.fx.floatText(...this.goldFloat(), `+${res.bonusGold}`, { color: C.goldLight, size: 36 });
      sfx.coin();
    }
    if (this.dead) return;
    await this.finishPlay(ref ? tgt : DECK);
  }

  /** 레벨업 연출 (+별 진화) */
  async levelUpFx(tv, slot, starUp) {
    this.refreshBoard();
    sfx.match(slot.level);
    if (slot.level >= 5) unlock('MATCH_LV5');
    if (starUp) unlock('STAR_1');
    this.fx.ring(tv.x, tv.y, { color: C.goldLight, r1: 220 });
    this.fx.burst(tv.x, tv.y, { n: 16, tex: 'spark', colors: [C.goldLight, 0xffffff], speed: 380, g: 200, life: 0.6, scale: 0.6 });
    this.fx.floatText(tv.x, tv.y - 120, `Lv ${slot.level}`, { color: C.goldLight, size: 46 });
    this.hintOnce('match', '레벨업! 3레벨마다 ★ 진화 + 선물 카드', 1330);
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

  async castFx(v, def, res, target, tgt = target) {
    sfx.chime();
    const k = this.bt.s;
    await tweenTo(v, { x: tgt.x, y: tgt.y, rotation: 0, 'scale.x': 0.7 * k, 'scale.y': 0.7 * k }, 220, ease.inCubic);
    const vp = this.bp(v);
    this.fx.burst(vp.x, vp.y, { n: 20, tex: 'spark', colors: [0x9fd4ff, C.goldLight, 0xffffff], speed: 360, g: 0, life: 0.7, scale: 0.6 });
    this.fx.ring(vp.x, vp.y, { color: 0x9fd4ff, r1: 200 });
    v.destroy({ children: true });
    const tv = res.slot && res.ref ? this.board.viewAt('player', res.ref.row, res.ref.i) : null;
    const t = def.spell.type;
    if (t === 'gold' || t === 'invest') {
      if (res.gold > 0) await this.fx.coins({ x: 540, y: 1050 }, this.bp(this.hud.goldPos()), Math.min(8, res.gold), () => sfx.coin());
      if (t === 'invest' && tv) {
        await this.fx.coins(this.bp(this.hud.goldPos()), tv, 6, () => sfx.coin());
        this.refreshBoard();
        this.fx.floatText(tv.x, tv.y - 120, `+${Math.round(res.pct)}%`, { color: C.goldLight, size: 48 });
        await tv.pulse(0.18);
      }
    } else if (t === 'levelUp' && tv) {
      await this.levelUpFx(tv, res.slot, res.starUp);
    } else if (t === 'grant' && tv) {
      this.refreshBoard();
      sfx.heal();
      this.fx.burst(tv.x, tv.y + 60, { n: 16, tex: 'spark', colors: [0x9fd4ff, 0xffffff], speed: 160, g: -300, life: 0.9, scale: 0.5, jitter: 140 });
      await tv.pulse(0.15);
    } else if ((t === 'buffFront' || t === 'buffSpeed') && res.targets) {
      this.refreshBoard();
      const rose = t === 'buffFront', col = rose ? 0xff9ac8 : 0xbff0d8;
      sfx.heal();
      for (const q of res.targets) {
        const o = this.board.viewAt('player', q.row, q.i);
        if (!o) continue;
        this.fx.burst(o.x, o.y + 40, { n: 14, tex: rose ? 'star' : 'spark', colors: [col, 0xffffff], speed: 220, g: rose ? 120 : -80, life: 0.9, scale: 0.5, jitter: 120 });
        this.fx.ring(o.x, o.y, { color: col, r1: 150 });
        this.fx.floatText(o.x, o.y - 120, rose ? `ATK +${res.amount}` : `SPD +${res.amount}`, { color: col, stroke: 0x2a0a20, size: 42 });
        o.pulse(0.12);
        o.popStat(rose ? 'atk' : 'speed');
        await wait(90);
      }
      await wait(350);
    } else if (t === 'rewind') {
      this.fx.ring(target.x, target.y, { color: 0xbcc2f2, r0: 260, r1: 20, ms: 500 }); // 되감기: 안쪽으로 모이는 고리
      await wait(250);
    } else if (t === 'sacrificeBuff' && res.removed) {
      const p = target;
      this.fx.burst(p.x, p.y, { n: 30, tex: 'shard', colors: [0x9a2a4a, C.ivory, 0x3a0a1a], speed: 520, g: 1000, life: 1.0, scale: 1.0 });
      sfx.death();
      this.fx.shake(14);
      this.refreshBoard();
      for (const o of this.board.views.player.values()) { this.fx.ring(o.x, o.y, { color: 0xff5070, r1: 150 }); o.pulse(0.12); }
      await wait(300);
    }
  }

  // ---- 전투 -----------------------------------------------------------------------

  cycleSpeed() {
    if (!this.player || this.player.skip) return; // 전투 재생 중에만 (끝 대사·배너 연출 배속은 건드리지 않음)
    const cur = getBattleSpeed();
    setBattleSpeed(cur === 1 ? 2 : cur === 2 ? 4 : 1); // 리스너(onEnter)가 라벨·tweenConfig 갱신
  }

  /** 건너뛰기: 한 번 누르면 배속·건너뛰기 버튼 모두 잠근다 */
  skipBattle() {
    if (!this.player || this.player.skip) return;
    this.player.setSkip();
    this.setBattleButtons(false);
  }

  setBattleButtons(on, hide = false) { this.speedBtn.setEnabled(on); this.skipBtn.setEnabled(on); this.speedBtn.visible = this.skipBtn.visible = !hide; }

  /** 운명의 저울 갱신 */
  updateScale(views) {
    const sum = { A: 0, B: 0 };
    for (const v of views.values()) if (v.visible && !v.destroyed) sum[v.side] += Math.max(0, v.cur?.hp ?? 0);
    this.hpSum = sum;
    const tot = sum.A + sum.B || 1, k = sum.A / tot;
    const { x0, w, y } = L.bar;
    this.balance.clear()
      .roundRect(x0 - 6, y - 18, w + 12, 36, 18).fill({ color: 0x12081a }).stroke({ color: C.gold, width: 2 })
      .roundRect(x0, y - 12, w * k, 24, 12).fill({ color: C.gold })
      .roundRect(x0 + w * k, y - 12, w * (1 - k), 24, 12).fill({ color: C.enemy })
      .circle(x0 + w * k, y, 16).fill({ color: C.goldLight }).stroke({ color: C.goldDark, width: 3 });
    this.scaleA.text = `아군 ${format(sum.A)}`;
    this.scaleB.text = `적 ${format(sum.B)}`;
  }

  async battle() {
    const r = this.run;
    this.phase = 'battle';
    this.handView.enabled = false;
    this.handView.selected = null;
    this.hint.visible = false;
    this.hud.setHelpEnabled(false);
    // 손패/안내판 숨김 → 전투 컨트롤
    await Promise.all([
      tweenTo(this.handView, { y: this.handView.home.hideY }, 260, ease.inQuad),
      tweenTo(this.status, { alpha: 0 }, 200),
      tweenTo(this.discardZone, { alpha: 0 }, 200),
      tweenTo(this.deck, { alpha: 0 }, 200),
    ]);
    if (this.dead) return;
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
    tweenConfig.battle = getBattleSpeed();
    this.speedBtn.setLabel(`×${getBattleSpeed()}`);
    this.setBattleButtons(true);
    this.player = new CombatPlayer({
      views, fx: this.fx, hand: this.hand2, cardLayer: this.board.cardLayer,
      portraits: { A: this.bp(this.hud.cameoPos()), B: this.bp({ x: L.cameoB.x + edge().left, y: L.cameoB.y }) },
      onEvent: (ev) => {
        this.updateScale(views);
        this.battleLines(ev, views);
        if (ev.type === 'defect') this.hintOnce('defect', '충성도가 0이 돼서 상대 편으로 변절했어요!', 1330);
      },
      onRound: (n) => { this.roundText.text = `라운드 ${n}`; tween(200, (t) => this.roundText.scale.set(1 + 0.2 * Math.sin(t * Math.PI)), ease.linear); },
    });
    this.hpStart = null;
    this.lowSaid = { A: false, B: false };
    this.updateScale(views);
    this.hpStart = { ...this.hpSum };
    await this.player.play(events);
    if (this.dead) return;
    const skipped = this.player.skip;
    this.player = null;
    this.setBattleButtons(false, true); // 끝 대사·배너 동안은 눌러도 소용없으니 잠근다

    // 끝 대사 → (끝나면) 배너 / 패배 팝업 / 하트 / 보상. 건너뛰기 후에도 잠깐은 보이게 배속을 낮춘다.
    tweenConfig.battle = skipped ? 2 : getBattleSpeed();
    await this.talk.flush();
    if (this.dead) return;
    await this.endLines(end);
    if (this.dead) return;
    tweenConfig.battle = 1;

    const res = r.applyResult(end);
    await wait(150);
    if (this.dead) return;
    if (res.win) { unlock('FIRST_WIN'); sfx.victory(); await showBanner(this.overlay, '승리!', { color: 0x8a6414, sub: `${end.rounds}라운드, 생존 ${end.survivors.A}`, hold: 900 }); }
    else if (end.winner === 'B') {
      sfx.defeat();
      await showBanner(this.overlay, '패배', { color: 0x3a1020, sub: `남은 적 ${end.survivors.B} → 하트 -${res.heartsLost}`, hold: 1200 });
      await this.hud.loseHearts(r.hearts + res.heartsLost, r.hearts);
    } else await showBanner(this.overlay, '무승부', { color: 0x3a3050, sub: '하트 손실 없음', hold: 800 });
    if (this.dead) return;

    this.battleBar.visible = false;
    this.hud.setHelpEnabled(true);
    if (res.over || res.victory) {
      this.saveRecord(res.victory);
      if (res.victory) unlock(`CORONATION_${r.princess.id.toUpperCase()}`);
      return this.mgr.go('end', { run: r, victory: res.victory });
    }
    // 보상 화면 전에 보드를 전투 전 상태(내 카드 원본)로 되돌린다
    const rivalTitle = PRINCESS_BY_ID[r.rival.princessId].title;
    const rewardPool = r.rival.pool;
    await this.cleanupBattle();
    if (this.dead) return;
    if (res.assistant) {
      const p = PRINCESS_BY_ID[res.assistant];
      sfx.chime();
      await showBanner(this.overlay, '보조 공주 합류', { color: C.wine, sub: `${p.title} ${p.nameKo}의 카드가 풀에 들어와요`, hold: 1300 });
      if (this.dead) return;
    }
    if (res.stolen.length) toast(this.overlay, `영구 포섭! ${res.stolen.length}장이 손패로`, 1000);
    if (res.rewards) {
      const id = await chooseCard(this.overlay, r.defs, res.rewards, {
        title: '운명의 카드', sub: `${rivalTitle}의 카드 한 장을 포섭하세요`, faceDown: true,
        reroll: this.rerollOpts(() => rewardPool),
      });
      if (this.dead) return;
      r.takeReward(id);
      await this.flyToDeck(id);
      if (this.dead) return;
      toast(this.overlay, `${r.defs[id]?.nameKo ?? '카드'} — 손패와 풀에 추가`, 1400);
    }
    this.saveRecord(false, true);
    await this.nextDay();
  }

  async flyToDeck(id) {
    const s = new Sprite(getOval(`card:${id}`));
    const k = this.bt.s, from = this.bs({ x: 540, y: 880 });
    s.anchor.set(0.5); s.width = 160 * k; s.height = 185 * k; s.position.set(from.x, from.y);
    (STAGE.landscape ? this.fxTop : this.fxLayer).addChild(s);
    sfx.whoosh();
    await tweenTo(s, { x: DECK.x, y: DECK.y, width: 40, height: 46, alpha: 0.4 }, 420, ease.inCubic);
    s.destroy();
    const dp = this.bp(DECK);
    this.fx.burst(dp.x, dp.y, { n: 10, tex: 'spark', colors: [C.goldLight], speed: 200, g: 0, life: 0.5, scale: 0.5 });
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
    await Promise.all([
      ...[...this.board.views.player.values()].map((v) => { v.alpha = 0; return tweenTo(v, { alpha: 1 }, 260); }),
      tweenTo(this.handView, { y: this.handView.home.y }, 300, ease.outCubic),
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

  /** 승자 대사 → 패자 대사 (무승부는 없음). 둘 다 끝날 때까지 기다린다 */
  async endLines(end) {
    if (end.winner !== 'A' && end.winner !== 'B') return;
    const [w, l] = end.winner === 'A' ? ['player', 'enemy'] : ['enemy', 'player'];
    const a = this.say(w, 'win', 1000);
    await wait(650);
    await Promise.all([a, this.say(l, 'lose', 1000)]);
  }

  /** 최고 기록 저장 (storage) */
  saveRecord(victory, progressOnly = false) {
    {
      const key = '7pm.best14'; // 14일 런 기록 (21일 시절 기록과 분리)
      const rec = storage.getJSON(key, {});
      rec.bestDay = Math.max(rec.bestDay ?? 0, this.run.day);
      rec.byPrincess = rec.byPrincess ?? {};
      const p = (rec.byPrincess[this.run.princess.id] ??= { wins: 0, bestDay: 0 });
      p.bestDay = Math.max(p.bestDay, this.run.day);
      if (victory && !progressOnly) { rec.victories = (rec.victories ?? 0) + 1; p.wins++; }
      rec.bestHit = Math.max(rec.bestHit ?? 0, this.run.stats.bestHit);
      storage.setJSON(key, rec);
    }
  }
}
