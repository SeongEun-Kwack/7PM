// 결과: 대관식 승리 / 운명 단절. 런 통계 + 최고 기록, 타이틀로 또는 엔들리스 계속
import { Container, Sprite } from 'pixi.js';
import { getTexture } from '../assets/AssetLoader.js';
import { format } from '../core/bignum.js';
import { sfx } from '../core/sfx.js';
import { storage } from '../core/storage.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { unlock } from '../platform/achievements.js';
import { FINAL_DAY } from '../logic/run.js';
import { C } from '../view/theme.js';
import { makeText, makeButton, makePanel, makeRibbon, makeCameo } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { STAGE, pick, coverBg } from '../view/layout.js';
import { tween, ease } from '../view/tween.js';

export class EndScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
  }

  enter({ run, victory, relayout = false }) {
    const c = this.container;
    const bg = new Sprite(getTexture('ui:bg'));
    if (STAGE.landscape) coverBg(bg);
    c.addChild(bg);
    // 가로: 왼쪽 열(리본·초상·이름) / 오른쪽 열(통계·기록·버튼). 세로 값은 기존 리터럴 그대로
    const L = pick({ lx: 540, rx: 540, title: 240, cam: 560, name: 790, sub: 850, panel: 1200, btn: 1720 },
      { lx: 480, rx: 1340, title: 300, cam: 590, name: 830, sub: 890, panel: 440, btn: 940 });
    const fxLayer = new Container();
    this.fx = new Fx(fxLayer, c);
    const p = run.princess;
    const title = makeRibbon(victory ? '대관식의 주인' : '운명의 실이 끊어졌다', { width: pick(760, 560), height: 120, size: 54, color: victory ? 0x8a6414 : 0x3a1020 });
    title.position.set(L.lx, L.title);
    const cam = makeCameo(`portrait:${p.id}`, 150, victory ? C.goldLight : 0x8a8090);
    cam.position.set(L.lx, L.cam);
    const name = makeText(`${p.title} ${p.nameKo}`, { size: 44, bold: true, fill: C.goldLight });
    name.position.set(L.lx, L.name);
    const sub = makeText(victory ? '자정의 종이 울렸다. 왕관은 그대의 것.' : `${run.day}일차, 시곗바늘이 멈췄다.`, { size: 30, fill: C.cream });
    sub.position.set(L.lx, L.sub);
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
    const panel = makePanel(900, 640);
    panel.position.set(L.rx, L.panel);
    c.addChild(panel);
    rows.forEach(([k, v], i) => {
      const a = makeText(k, { size: 32, fill: C.ink, anchor: [0, 0.5] });
      a.position.set(L.rx - 374, L.panel - 240 + i * 60);
      const b = makeText(v, { size: 32, bold: true, fill: C.wine, anchor: [1, 0.5] });
      b.position.set(L.rx + 374, L.panel - 240 + i * 60);
      c.addChild(a, b);
    });
    const rec = storage.getJSON('7pm.best14', {});
    const best = makeText(`최고 기록 ${rec.bestDay ?? run.day}일차, 대관식 ${rec.victories ?? 0}회`, { size: 26, fill: C.cream });
    best.position.set(L.rx, L.panel + 372);
    c.addChild(best);

    const home = makeButton('타이틀로', { width: 420, height: 120, variant: 'secondary', onTap: () => this.mgr.go('title') });
    const main = victory
      ? makeButton('계속', { width: 420, height: 120, onTap: () => { unlock('ENDLESS'); run.continueEndless(); this.mgr.go('run', { run }); } })
      : makeButton('같은 공주로 다시', { width: 420, height: 120, size: 36, onTap: () => this.mgr.go('run', { princessId: p.id }) });
    home.position.set(L.rx - 230, L.btn);
    main.position.set(L.rx + 230, L.btn);
    c.addChild(home, main);
    c.addChild(fxLayer);
    if (victory) {
      if (!relayout) sfx.victory();
      const shower = () => { if (!c.destroyed) { this.fx.burst(Math.random() * STAGE.w, -20, { n: 6, tex: 'star', colors: [C.goldLight, 0xffffff, C.rose], speed: 120, g: 260, dir: Math.PI / 2, spread: 1, life: 3, scale: 0.5, shrink: false }); } };
      this.timer = setInterval(shower, 250);
    } else if (!relayout) sfx.defeat();
    cam.scale.set(0.6);
    tween(500, (_t, e) => cam.scale.set(0.6 + 0.4 * e), ease.outBack);
  }

  exit() { clearInterval(this.timer); this.fx.destroy(); }
}
