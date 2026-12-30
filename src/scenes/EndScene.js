// 결과: 대관식 승리 / 운명 단절. 런 통계 + 최고 기록, 타이틀로 또는 집권 모드 계속
import { Container, Graphics, Ticker } from 'pixi.js';
import { format } from '../core/bignum.js';
import { loadRecord } from '../core/record.js';
import { sfx } from '../core/sfx.js';
import { stopBgm } from '../core/bgm.js';
import { PRINCESS_BY_ID, reignTitle } from '../data/princesses.js';
import { FINAL_DAY, reignDate } from '../logic/run.js';
import { C, M } from '../view/theme.js';
import { makeText, makeButton, makePanel, makeRibbon, makeCameo, layBackdrop } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { makeMuteButton } from '../view/Hud.js';
import { tween, ease, wait } from '../view/tween.js';
import { V, COVER } from '../view/layout.js';

/** 재위 n일 → 'y년 d일' */
const reignText = (n) => { const d = reignDate(FINAL_DAY + n); return `${d.year}년 ${d.dayInYear}일`; };

const CAMEO_R = 150;
const CROWN_Y = -218; // 카메오 중심에서 왕관 중심까지 (액자 윗변에 살짝 얹힌다)

/** 매트 놋쇠 왕관: 평면 2톤 + 보석 3개. 중심 0,0, 폭 약 190 */
function makeCrown() {
  const line = { color: M.brassEdge, width: 8, join: 'round' };
  const g = new Graphics()
    .poly([-80, 36, -95, -38, -44, -4, 0, -54, 44, -4, 95, -38, 80, 36]).fill({ color: M.brass }).stroke(line)
    .roundRect(-84, 22, 168, 30, 10).fill({ color: M.brassShade }).stroke(line);
  for (const [x, y] of [[-95, -42], [0, -59], [95, -42]]) g.circle(x, y, 11).fill({ color: C.goldLight }).stroke({ ...line, width: 5 });
  g.circle(0, 37, 10).fill({ color: C.hp }).circle(-48, 37, 7).fill({ color: C.ivory }).circle(48, 37, 7).fill({ color: C.ivory });
  return g;
}

/** 카메오 뒤 햇살. 그라데이션 없이 길이가 다른 부채꼴을 겹쳐 끝을 옅게 한다 */
function makeSunburst() {
  const g = new Graphics();
  const N = 14, half = (Math.PI / N) * 0.45;
  for (const len of [320, 470, 620]) {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      g.poly([0, 0, Math.cos(a - half) * len, Math.sin(a - half) * len, Math.cos(a + half) * len, Math.sin(a + half) * len]);
    }
    g.fill({ color: C.gold, alpha: 0.07 });
  }
  g.circle(0, 0, 250).fill({ color: C.goldLight, alpha: 0.1 }).circle(0, 0, 205).fill({ color: C.goldLight, alpha: 0.14 });
  return g;
}

export class EndScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
  }

  enter({ run, victory }) {
    stopBgm();
    const c = (this.body = new Container()); // 가운데 앵커: 덩어리 전체를 화면 가운데에 두고, 넘치면 줄인다
    const world = new Container(); // 흔들림 대상 (body 의 자리는 layout() 이 정한다)
    world.addChild(c);
    this.container.addChild(world);
    const fxLayer = new Container();
    fxLayer.label = 'fx'; // 축하 입자 (이펙트층)
    this.fx = new Fx(fxLayer, world);
    const p = run.princess;
    const title = makeRibbon(victory ? '대관식의 주인' : run.endless ? '여왕의 치세가 끝났다' : '운명의 실이 끊어졌다', { width: 760, height: 120, size: 54, color: victory ? M.brass : C.wine, textColor: victory ? M.brassText : 0xffffff });
    const cam = makeCameo(`portrait:${p.id}`, CAMEO_R, victory ? M.brass : 0x8a8090);
    let hero = cam, crown = null; // 승리: 카메오 + 왕관을 한 묶음으로 쌓는다
    if (victory) {
      crown = makeCrown();
      crown.y = CROWN_Y;
      hero = new Container();
      hero.addChild(cam, crown);
    }
    const name = makeText(`${reignTitle(p, run.endless)} ${p.nameKo}`, { size: 44, bold: true, fill: C.goldLight });
    const sub = makeText(victory ? '자정의 종이 울렸다. 왕관은 그대의 것.' : `${run.day}일차, 시곗바늘이 멈췄다.`, { size: 30, fill: C.cream });
    title.x = hero.x = name.x = sub.x = 540;
    c.addChild(title, hero, name, sub);

    const s = run.stats;
    const assist = run.assistant ? PRINCESS_BY_ID[run.assistant] : null;
    const rows = [
      run.endless ? ['재위', `${reignText(run.day - FINAL_DAY)}, 레갈리아 ${run.regalia.length}개`] : ['도달 일차', `${run.day}일 / ${FINAL_DAY}일`],
      ['전투', `${s.wins}승 ${s.losses}패${s.draws ? ` ${s.draws}무` : ''}`],
      ['남은 하트', `${run.hearts} / ${run.maxHearts}`],
      ['레벨업', `${s.matches}회`],
      ['최고 별', `★ ${s.maxStar}`],
      ['최대 일격', format(s.bestHit)],
      ['포섭, 버린 카드', `${s.stolen}, ${s.discards}`],
      ['보조 공주', assist ? `${assist.title}` : '없음'],
    ];
    // 통계 판: 줄 수에 맞춘 높이, 위아래 여백 같게 (판과 글자를 한 묶음으로 쌓는다)
    const ROW = 60, PAD = 44, TXT = 40;
    const ph = (rows.length - 1) * ROW + TXT + PAD * 2;
    const stats = new Container();
    stats.x = 540;
    const panel = makePanel(820, ph); // 중심 0,0
    stats.addChild(panel);
    rows.forEach(([k, v], i) => {
      const y = -ph / 2 + PAD + TXT / 2 + i * ROW;
      const a = makeText(k, { size: 32, fill: C.ink, anchor: [0, 0.5] });
      a.position.set(-340, y);
      const b = makeText(v, { size: 32, bold: true, fill: C.wine, anchor: [1, 0.5] });
      b.position.set(340, y);
      stats.addChild(a, b);
    });
    c.addChild(stats);
    const rec = loadRecord();
    const top = run.endless ? `최고 재위 ${reignText(rec.bestReign ?? run.day - FINAL_DAY)}` : `최고 기록 ${rec.bestDay ?? run.day}일차`;
    const best = makeText(`${top}, 대관식 ${rec.victories ?? 0}회`, { size: 26, fill: C.cream });
    best.x = 540;
    c.addChild(best);

    const home = makeButton('타이틀로', { width: victory ? 398 : 520, height: 120, dark: victory, onTap: () => this.mgr.go('title') }); // 주 행동(초록)은 화면에 하나
    const btns = new Container();
    home.x = victory ? 329 : 540; // 두 버튼 398×2 + 틈 24 = 통계 판 폭 820
    btns.addChild(home);
    if (victory) {
      const more = makeButton('집권 모드로', { width: 398, height: 120, size: 36, onTap: () => { run.continueEndless(); this.mgr.go('run', { run }); } });
      more.x = 751;
      btns.addChild(more);
    }
    c.addChild(btns);

    // 세로 쌓기: 각 요소의 실제 높이를 재서 정해진 간격으로 위에서부터 놓고, 덩어리 전체를 화면 세로 가운데에 둔다.
    // 간격은 두 단계: 묶음 사이 G, 묶음 안 g (이름↔부제, 판↔최고 기록)
    const G = 56, g = 16;
    const stack = [[title, 0], [hero, G], [name, G], [sub, g], [stats, G], [best, g], [btns, G]];
    const span = (o) => { const b = o.getLocalBounds(); return { top: b.y * o.scale.y, h: b.height * o.scale.y }; };
    const total = stack.reduce((sum, [o, gap]) => sum + gap + span(o).h, 0);
    this.total = total;
    let y = -total / 2;
    for (const [o, gap] of stack) { const m = span(o); y += gap; o.y = y - m.top; y += m.h; }
    c.pivot.x = 540;
    this.mute = makeMuteButton();
    this.layout();
    this.container.addChild(fxLayer, this.mute);
    if (victory) this._coronation({ title, hero, cam, crown, name, sub, stats, best, btns });
    else {
      sfx.runOver();
      cam.scale.set(0.6);
      tween(500, (_t, e) => cam.scale.set(0.6 + 0.4 * e), ease.outBack);
    }
  }

  /** 대관식 등장 (약 1.9초): 번쩍 → 제목 쾅 → 초상과 햇살 → 왕관 낙하 → 통계와 버튼. 그 뒤에는 햇살 회전과 별비만 남는다 */
  async _coronation({ title, hero, cam, crown, name, sub, stats, best, btns }) {
    const c = this.body, fx = this.fx;
    const live = () => !this.dead && !c.destroyed;
    /** body 좌표 → 스테이지 좌표 (흔들림 제외) */
    const stageY = (y) => c.y + y * c.scale.y;

    const dim = new Graphics().rect(...COVER).fill({ color: 0x000000 });
    dim.alpha = 0.55;
    // 꽃가루와 별비는 내용 뒤에서 내린다 (통계 숫자를 가리지 않게)
    const rain = new Container();
    rain.label = 'fx';
    this.backFx = new Fx(rain, new Container());
    this.container.addChildAt(dim, 1); // 바탕 위, 내용 아래
    this.container.addChildAt(rain, 2);
    const sun = makeSunburst();
    sun.position.set(540, hero.y);
    c.addChildAt(sun, 0);
    this.spin = (t) => { sun.rotation += (t.deltaMS / 1000) * 0.12; };
    Ticker.shared.add(this.spin);
    // 숨긴 것은 눌리지 않는다
    for (const o of [title, hero, crown, sun, name, sub, stats, best, btns]) o.visible = false;

    /** 아래에서 떠오르며 나타난다 */
    const rise = (...list) => list.forEach((o) => {
      const y = o.y;
      o.visible = true; o.alpha = 0; o.y = y + 50;
      tween(300, (_t, e) => { o.alpha = e; o.y = y + 50 * (1 - e); }, ease.outCubic);
    });

    await wait(180); // 장면 전환 막이 걷힌 뒤
    if (!live()) return;
    sfx.crowned();
    fx.flash(0xfff1c4, 0.9, 450);
    fx.shake(16);

    await wait(100);
    if (!live()) return;
    title.visible = true;
    await tween(380, (t, e) => { title.scale.set(2.4 - 1.4 * e); title.alpha = Math.min(1, t * 3); }, ease.outBack);
    if (!live()) return;
    fx.shake(20);

    hero.visible = sun.visible = true;
    tween(380, (t, e) => { cam.scale.set(0.3 + 0.7 * e); cam.alpha = Math.min(1, t * 3); }, ease.outBack);
    tween(600, (_t, e) => { sun.alpha = e; sun.scale.set(0.4 + 0.6 * e); dim.alpha = 0.55 * (1 - e); }, ease.outCubic)
      .then(() => { if (!dim.destroyed) dim.destroy(); });

    await wait(400);
    if (!live()) return;
    crown.visible = true;
    await tween(320, (t, e) => { crown.y = CROWN_Y - 420 * (1 - e); crown.rotation = -0.5 * (1 - e); crown.alpha = Math.min(1, t * 4); }, ease.inCubic);
    if (!live()) return;
    // 착지
    const y = stageY(hero.y + CROWN_Y + 40);
    fx.shake(30);
    fx.flash(C.goldLight, 0.25, 250);
    fx.ring(540, y, { r0: 60, r1: 520, width: 22, ms: 600 });
    fx.burst(540, y, { n: 28, tex: 'spark', colors: [C.goldLight, C.gold, 0xffffff], speed: 900, life: 0.9, g: 500, scale: 0.8 });
    for (const side of [-1, 1]) { // 양옆 꽃가루
      this.backFx.burst(side < 0 ? V.left : V.right, V.H * 0.62, { n: 24, tex: 'shard', colors: [C.gold, C.goldLight, C.rose, 0xffffff], speed: 1700, life: 1.6, g: 900, scale: 0.7, dir: -Math.PI / 2 - side * 0.5, spread: 0.7, spin: 14, shrink: false });
    }
    tween(260, (t) => { const k = Math.sin(t * Math.PI) * 0.08; cam.scale.set(1 + k, 1 - k); }, ease.linear);
    const shower = () => { if (live()) this.backFx.burst(V.left + Math.random() * V.W, -20, { n: 4, tex: 'star', colors: [C.goldLight, 0xffffff, C.rose], speed: 120, g: 260, dir: Math.PI / 2, spread: 1, life: 3, scale: 0.5, shrink: false }); };
    this.timer = setInterval(shower, 250);

    await wait(100);
    if (!live()) return;
    rise(name, sub);
    await wait(200);
    if (!live()) return;
    rise(stats);
    await wait(130);
    if (!live()) return;
    rise(best, btns);
  }

  layout() {
    if (!this.total) return;
    layBackdrop(this.container);
    this.mute.position.set(V.right - 84, 84);
    this.body.position.set(540, V.H / 2);
    this.body.scale.set(Math.min(1.1, V.W / 1080, (V.H - 80) / this.total));
  }

  exit() {
    this.dead = true;
    clearInterval(this.timer);
    if (this.spin) Ticker.shared.remove(this.spin);
    this.fx.destroy();
    this.backFx?.destroy();
  }
}
