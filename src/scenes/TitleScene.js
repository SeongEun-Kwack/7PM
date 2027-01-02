// 타이틀: 가운데 큰 초상을 화살표(←/→, 스와이프)로 돌려 공주를 고르고, 뒤에는 그 진영 카드 4장이 펼쳐진다
import { Container, Graphics, Sprite } from 'pixi.js';
import { getTexture } from '../assets/AssetLoader.js';
import { adSlot } from '../core/adSlot.js';
import { PRINCESSES } from '../data/princesses.js';
import { loadRecord } from '../core/record.js';
import { sfx } from '../core/sfx.js';
import { playBgm } from '../core/bgm.js';
import { toggleHeartRule } from '../core/heartRule.js';
import { C, M } from '../view/theme.js';
import { makeText, makeButton, makeRibbon, makeCameo, fitText, layBackdrop, toast } from '../view/ui.js';
import { makeHelpButton, makeMuteButton } from '../view/Hud.js';
import { CardView } from '../view/CardView.js';
import { longPress } from '../view/press.js';
import { showInspect } from '../view/overlays.js';
import { tween, tweenTo, ease } from '../view/tween.js';
import { showTutorial } from '../view/Tutorial.js';
import { V, fitOverlay } from '../view/layout.js';

// 가운데 묶음(카드, 초상, 이름, 화살표)은 자기 좌표계로 짜고, layout() 이 로고와 시작 버튼 사이에 맞춘다
const CX = 540, PY = 1030;          // 초상 중심 (묶음 좌표)
const MID = { y: 1090, h: 940 };    // 묶음의 세로 중심과 높이
const SLIDE = 180, SWIPE = 80;      // 초상 슬라이드 거리, 스와이프 판정 거리
/** 카드 4장의 자리: 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래 (바깥으로 기운 부채꼴) */
const FAN = [
  { x: 226, y: 828, r: -0.16 },
  { x: 854, y: 828, r: 0.22 },
  { x: 200, y: 1282, r: -0.25 },
  { x: 880, y: 1282, r: 0.25 },
];
const CARD_SCALE = 1.4;

export class TitleScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
    this.index = 0;
    this.starting = false;
    this.time = 0;
    this.press = 1;                  // 시작 버튼 눌림 배율 (맥박과 곱한다)
  }

  enter() {
    playBgm('title');
    const c = this.container;
    // 타이틀 로고 이미지 (사용자 제공, 12-22). 부제까지 그림에 포함
    const logo = (this.logo = new Sprite(getTexture('ui:logo')));
    logo.anchor.set(0.5);
    c.addChild(logo);
    // 플레이테스트: 로고를 연달아 5번 누르면 하트 손실 규칙을 바꾼다 (core/heartRule.js)
    let taps = 0, last = 0;
    logo.eventMode = 'static';
    logo.on('pointertap', () => {
      const now = performance.now();
      taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps < 5) return;
      taps = 0;
      toast(this.overlay, `시험 규칙: ${toggleHeartRule() === 'half' ? 'H안' : '이전 규칙'}`, 600);
    });

    // 뒤에서부터: 카드 → 초상 → 이름 → 화살표
    const mid = (this.mid = new Container());
    mid.pivot.set(CX, MID.y);
    c.addChild(mid);
    this.cards = new Container();
    this.cards.eventMode = 'passive'; // 카드만 길게 누르기를 받는다
    this.portrait = new Container();  // 위아래로 떠 있는 층
    this.portrait.position.set(CX, PY);
    this.portrait.eventMode = 'none';
    this.label = new Container();
    this.label.position.set(CX, 1400);
    mid.addChild(this.cards, this.portrait, this.label);

    this.arrows = [-1, 1].map((dir) => {
      const a = this.makeArrow(dir);
      a.position.set(CX + dir * 430, PY + 25);
      mid.addChild(a);
      return a;
    });

    this.startWrap = new Container();
    this.startBtn = makeButton('운명 시작', { width: 500, height: 144, size: 56, tone: 'brass', silent: true, onTap: () => this.start() });
    this.startBtn.on('pointerdown', () => { if (this.startBtn.enabled) this.press = 0.94; });
    const release = () => { this.press = 1; };
    this.startBtn.on('pointerup', release);
    this.startBtn.on('pointerupoutside', release);
    this.startWrap.addChild(this.startBtn);
    c.addChild(this.startWrap);

    const rec = loadRecord();
    const best = makeText(rec.bestDay ? `최고 기록: ${rec.bestDay}일차, 대관식 ${rec.victories ?? 0}회` : '시곗바늘이 자정을 가리키면, 왕관의 주인이 정해진다', { size: 24, fill: C.cream });
    best.alpha = 0.8;
    this.best = best;
    c.addChild(best);
    // 도움말: 게임 화면과 같은 버튼, 같은 모달
    const help = (this.help = makeHelpButton(() => showTutorial(this.overlay, { cards: this.mgr.data.cards })));
    c.addChild(help);
    this.mute = makeMuteButton();
    c.addChild(this.mute);
    // 광고 동의를 다시 고르는 버튼: 법으로 필요한 지역(유럽 등)의 앱에서만 보인다
    const privacy = (this.privacy = makeButton('광고 설정', { width: 200, height: 72, size: 28, dark: true, onTap: () => this.mgr.ads?.showPrivacy() }));
    privacy.visible = false;
    c.addChild(privacy);
    this.mgr.ads?.watchPrivacy((on) => { privacy.visible = on; });
    this.overlay = new Container();
    c.addChild(this.overlay);

    this.layout();
    this.listenInput();
    this.select(0, true);
  }

  /** 위: 로고, 도움말 / 아래: 시작 버튼, 기록 / 그 사이: 공주 묶음 */
  layout() {
    if (!this.overlay) return;
    layBackdrop(this.container);
    fitOverlay(this.overlay);
    const H = V.H, k = Math.max(0.86, Math.min(1.12, H / 1860)), half = 283 * k; // 로고 높이 566 의 절반
    const logoY = 42 + half + Math.max(0, H - 1920) * 0.08;
    this.logo.scale.set((640 / this.logo.texture.width) * k);
    this.logo.position.set(CX, logoY);
    this.help.position.set(V.right - 84, 84);
    this.mute.position.set(V.right - 84, 208); // 로고와 겹치지 않게 도움말 아래 (터치 지름 124)
    this.privacy.position.set(V.left + 130, 84);
    this.startWrap.position.set(CX, H - 220);
    this.best.position.set(CX, H - 70);
    const top = logoY + half - 10, bottom = H - 220 - 90;
    this.mid.position.set(CX, (top + bottom) / 2);
    this.mid.scale.set(Math.min(1.12, V.W / 1080, (bottom - top) / MID.h));
    this.swipeZone = [top, bottom - 40];
  }

  exit() { this.mgr.ads?.watchPrivacy(null); window.removeEventListener('keydown', this.onKey); }

  update(dt) {
    this.time += dt / 1000;
    if (this.portrait) this.portrait.y = PY + Math.sin(this.time * 2) * 10;
    if (this.startWrap) this.startWrap.scale.set(this.press * (this.starting ? 1 : 1 + 0.02 * (1 - Math.cos(this.time * 4))));
  }

  listenInput() {
    this.onKey = (e) => {
      if (e.repeat || this.overlay.children.length) return;
      if (e.key === 'ArrowLeft') this.step(-1);
      else if (e.key === 'ArrowRight') this.step(1);
    };
    window.addEventListener('keydown', this.onKey);
    // 좌우 스와이프: 카드와 초상 높이에서만 (위아래 버튼과 겹치지 않게)
    const c = this.container;
    c.eventMode = 'static';
    c.hitArea = { contains: () => true };
    let from = null;
    c.on('pointerdown', (e) => {
      const p = e.getLocalPosition(c);
      from = !this.overlay.children.length && p.y > this.swipeZone[0] && p.y < this.swipeZone[1] ? p : null;
    });
    const end = (e) => {
      if (!from) return;
      const p = e.getLocalPosition(c), dx = p.x - from.x, dy = p.y - from.y;
      from = null;
      if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) this.step(dx < 0 ? 1 : -1); // 왼쪽으로 밀면 다음
    };
    c.on('pointerup', end);
    c.on('pointerupoutside', end);
  }

  /** 노란 삼각 화살표. dir -1 왼쪽(이전), 1 오른쪽(다음) */
  makeArrow(dir) {
    const a = new Container();
    const inner = new Container();
    const tri = (y, color) => new Graphics()
      .poly([-38 * dir, y - 58, 46 * dir, y, -38 * dir, y + 58])
      .fill({ color }).stroke({ color, width: 20, join: 'round' });
    const face = tri(0, M.brass);
    inner.addChild(tri(10, M.brassShade), face);
    a.addChild(inner);
    a.eventMode = 'static'; a.cursor = 'pointer';
    a.hitArea = { contains: (x, y) => x * x + y * y < 90 * 90 };
    let over = false;
    const to = (s) => tweenTo(inner, { 'scale.x': s, 'scale.y': s }, 120, ease.outQuad);
    const down = (b) => { face.y = b ? 8 : 0; };
    a.on('pointerover', () => { over = true; to(1.1); });
    a.on('pointerout', () => { over = false; down(false); to(1); });
    a.on('pointerdown', () => { down(true); to(0.94); });
    a.on('pointerup', () => { down(false); to(over ? 1.1 : 1); });
    a.on('pointerupoutside', () => { down(false); to(1); });
    a.on('pointertap', () => this.step(dir));
    return a;
  }

  /** 이전(-1)/다음(1) 공주. 처음과 끝이 이어진다 */
  step(dir) {
    if (this.starting) return;
    const n = PRINCESSES.length;
    sfx.tick();
    this.select((this.index + dir + n) % n, false, dir);
  }

  select(k, instant = false, dir = Math.sign(k - this.index) || 1) {
    this.index = k;
    const p = PRINCESSES[k];
    adSlot.mark(p);
    this.showPortrait(p, instant, dir);
    this.dealCards(p, instant);
    this.showLabel(p, instant);
  }

  /** 새 층을 올리고 이전 층을 돌려준다. 연타 때는 아직 나가는 중인 층을 바로 지운다 */
  swap(parent) {
    const old = parent.children[parent.children.length - 1];
    for (const o of parent.children.slice(0, -1)) o.destroy({ children: true });
    const next = new Container();
    parent.addChild(next);
    return [next, old];
  }

  showPortrait(p, instant, dir) {
    const [next, old] = this.swap(this.portrait);
    next.addChild(makeCameo(`portrait:${p.id}`, 232, M.wood));
    if (instant) { old?.destroy({ children: true }); return; }
    next.x = SLIDE * dir; next.alpha = 0;
    const x0 = old?.x ?? 0, a0 = old?.alpha ?? 0;
    tween(340, (_t, e) => {
      if (!next.destroyed) { next.x = SLIDE * dir * (1 - e); next.alpha = e; }
      if (old && !old.destroyed) { old.x = x0 + (-SLIDE * dir - x0) * e; old.alpha = a0 * (1 - e); }
    }, ease.outCubic).then(() => { if (old && !old.destroyed) old.destroy({ children: true }); });
  }

  /** 그 진영의 유닛과 타워(건물) 중 무작위 4장. 화면 연출용이라 런 시드를 쓰지 않는다 */
  dealCards(p, instant) {
    const pool = this.mgr.data.cards.filter((d) => d.princess === p.id && (d.type === 'unit' || d.type === 'building'));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const [next, old] = this.swap(this.cards);
    const views = pool.slice(0, FAN.length).map((def) => {
      const v = new CardView({ def, level: 1 }, { gems: false });
      v.scale.set(CARD_SCALE);
      v.eventMode = 'static';
      longPress(v, () => { sfx.flip(); showInspect(this.container, v.model); });
      next.addChild(v);
      return v;
    });
    // q: 0 = 초상 뒤에 모임, 1 = 제자리
    const place = (v, i, q) => {
      const s = FAN[i];
      v.position.set(CX + (s.x - CX) * q, PY + (s.y - PY) * q);
      v.rotation = s.r * q;
    };
    if (instant) { old?.destroy({ children: true }); views.forEach((v, i) => place(v, i, 1)); return; }
    views.forEach((v, i) => { place(v, i, 0); v.alpha = 0; });
    const MS = 450, LAG = 50, ONE = 300;
    tween(MS, (t) => {
      if (old && !old.destroyed) old.alpha = Math.max(0, 1 - (t * MS) / 150);
      if (next.destroyed) return;
      views.forEach((v, i) => {
        const u = Math.max(0, Math.min(1, (t * MS - LAG * i) / ONE));
        place(v, i, ease.outBack(u));
        v.alpha = Math.min(1, u * 3);
      });
    }, ease.linear).then(() => { if (old && !old.destroyed) old.destroy({ children: true }); });
  }

  showLabel(p, instant) {
    const box = this.label;
    box.removeChildren().forEach((o) => o.destroy({ children: true }));
    const name = makeText(p.nameKo, { size: 64, fill: C.ivory, stroke: 0x0f172a, strokeWidth: 8 });
    fitText(name, 300);
    const rib = makeRibbon(p.title, { width: 290, height: 62, color: p.deep, size: 32 });
    rib.y = 78;
    const pas = makeText(p.passiveText, { size: 30, fill: C.cream });
    fitText(pas, 640);
    pas.y = 142;
    box.addChild(name, rib, pas);
    if (instant) { box.alpha = 1; return; }
    box.alpha = 0;
    tween(300, (_t, e) => { if (!box.destroyed) box.alpha = e; }, ease.outCubic);
  }

  async start() {
    if (this.starting) return;
    this.starting = true;
    this.press = 1;
    this.startBtn.setEnabled(false);
    sfx.chime();
    await this.mgr.go('run', { princessId: PRINCESSES[this.index].id });
  }
}
