// 결과: 대관식 승리 / 운명 단절. 런 통계 + 최고 기록, 타이틀로 또는 집권 모드 계속
import { Container } from 'pixi.js';
import { format } from '../core/bignum.js';
import { loadRecord } from '../core/record.js';
import { sfx } from '../core/sfx.js';
import { stopBgm } from '../core/bgm.js';
import { PRINCESS_BY_ID, reignTitle } from '../data/princesses.js';
import { FINAL_DAY } from '../logic/run.js';
import { C, M } from '../view/theme.js';
import { makeText, makeButton, makePanel, makeRibbon, makeCameo, layBackdrop } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { makeMuteButton } from '../view/Hud.js';
import { tween, ease } from '../view/tween.js';
import { V } from '../view/layout.js';

export class EndScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
  }

  enter({ run, victory }) {
    stopBgm();
    const c = (this.body = new Container()); // 가운데 앵커: 덩어리 전체를 화면 가운데에 두고, 넘치면 줄인다
    this.container.addChild(c);
    const fxLayer = new Container();
    fxLayer.label = 'fx'; // 축하 입자 (이펙트층)
    this.fx = new Fx(fxLayer, new Container());
    const p = run.princess;
    const title = makeRibbon(victory ? '대관식의 주인' : run.endless ? '여왕의 치세가 끝났다' : '운명의 실이 끊어졌다', { width: 760, height: 120, size: 54, color: victory ? M.brass : C.wine, textColor: victory ? M.brassText : 0xffffff });
    const cam = makeCameo(`portrait:${p.id}`, 150, victory ? M.brass : 0x8a8090);
    const name = makeText(`${reignTitle(p, run.endless)} ${p.nameKo}`, { size: 44, bold: true, fill: C.goldLight });
    const sub = makeText(victory ? '자정의 종이 울렸다. 왕관은 그대의 것.' : `${run.day}일차, 시곗바늘이 멈췄다.`, { size: 30, fill: C.cream });
    title.x = cam.x = name.x = sub.x = 540;
    c.addChild(title, cam, name, sub);

    const s = run.stats;
    const assist = run.assistant ? PRINCESS_BY_ID[run.assistant] : null;
    const rows = [
      ['도달 일차', `${run.day}일 / ${FINAL_DAY}일`],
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
    const best = makeText(`최고 기록 ${rec.bestDay ?? run.day}일차, 대관식 ${rec.victories ?? 0}회`, { size: 26, fill: C.cream });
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
    const stack = [[title, 0], [cam, G], [name, G], [sub, g], [stats, G], [best, g], [btns, G]];
    const span = (o) => { const b = o.getLocalBounds(); return { top: b.y * o.scale.y, h: b.height * o.scale.y }; };
    const total = stack.reduce((sum, [o, gap]) => sum + gap + span(o).h, 0);
    this.total = total;
    let y = -total / 2;
    for (const [o, gap] of stack) { const m = span(o); y += gap; o.y = y - m.top; y += m.h; }
    c.pivot.x = 540;
    this.mute = makeMuteButton();
    this.layout();
    this.container.addChild(fxLayer, this.mute);
    if (victory) {
      sfx.crowned();
      const shower = () => { if (!c.destroyed) { this.fx.burst(V.left + Math.random() * V.W, -20, { n: 6, tex: 'star', colors: [C.goldLight, 0xffffff, C.rose], speed: 120, g: 260, dir: Math.PI / 2, spread: 1, life: 3, scale: 0.5, shrink: false }); } };
      this.timer = setInterval(shower, 250);
    } else sfx.runOver();
    cam.scale.set(0.6);
    tween(500, (_t, e) => cam.scale.set(0.6 + 0.4 * e), ease.outBack);
  }

  layout() {
    if (!this.total) return;
    layBackdrop(this.container);
    this.mute.position.set(V.right - 84, 84);
    this.body.position.set(540, V.H / 2);
    this.body.scale.set(Math.min(1.1, V.W / 1080, (V.H - 80) / this.total));
  }

  exit() { clearInterval(this.timer); this.fx.destroy(); }
}
