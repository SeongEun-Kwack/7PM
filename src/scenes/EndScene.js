// 결과: 대관식 승리 / 운명 단절. 런 통계 + 최고 기록, 타이틀로 또는 엔들리스 계속
import { Container, Sprite } from 'pixi.js';
import { getTexture } from '../assets/AssetLoader.js';
import { format } from '../core/bignum.js';
import { sfx } from '../core/sfx.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';
import { FINAL_DAY } from '../logic/run.js';
import { C } from '../view/theme.js';
import { makeText, makeButton, makePanel, makeRibbon, makeCameo, makeBackdrop } from '../view/ui.js';
import { Fx } from '../view/fx.js';
import { tween, ease } from '../view/tween.js';

export class EndScene {
  constructor(mgr) {
    this.mgr = mgr;
    this.container = new Container();
  }

  enter({ run, victory }) {
    const c = this.container;
    c.addChild(makeBackdrop());
    const fxLayer = new Container();
    fxLayer.label = 'fx'; // 축하 입자 (이펙트층)
    this.fx = new Fx(fxLayer, c);
    const p = run.princess;
    const title = makeRibbon(victory ? '대관식의 주인' : '운명의 실이 끊어졌다', { width: 760, height: 120, size: 54, color: victory ? C.gold : C.wine, textColor: victory ? 0x5a3a00 : 0xffffff });
    title.position.set(540, 240);
    const cam = makeCameo(`portrait:${p.id}`, 150, victory ? C.goldLight : 0x8a8090);
    cam.position.set(540, 560);
    const name = makeText(`${p.title} ${p.nameKo}`, { size: 44, bold: true, fill: C.goldLight });
    name.position.set(540, 790);
    const sub = makeText(victory ? '자정의 종이 울렸다. 왕관은 그대의 것.' : `${run.day}일차, 시곗바늘이 멈췄다.`, { size: 30, fill: C.cream });
    sub.position.set(540, 850);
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
      ['포섭 · 버린 카드', `${s.stolen} · ${s.discards}`],
      ['보조 공주', assist ? `${assist.title}` : '없음'],
    ];
    const panel = makePanel(820, 560);
    panel.position.set(540, 1200);
    c.addChild(panel);
    rows.forEach(([k, v], i) => {
      const a = makeText(k, { size: 32, fill: C.ink, anchor: [0, 0.5] });
      a.position.set(200, 965 + i * 60);
      const b = makeText(v, { size: 32, bold: true, fill: C.wine, anchor: [1, 0.5] });
      b.position.set(880, 965 + i * 60);
      c.addChild(a, b);
    });
    let rec = {};
    try { rec = JSON.parse(localStorage.getItem('7pm.best') || '{}'); } catch { /* 무시 */ }
    const best = makeText(`최고 기록 ${rec.bestDay ?? run.day}일차 · 대관식 ${rec.victories ?? 0}회`, { size: 26, fill: C.cream });
    best.position.set(540, 1520);
    c.addChild(best);

    const home = makeButton('타이틀로', { width: victory ? 400 : 520, height: 120, dark: victory, onTap: () => this.mgr.go('title') }); // 주 행동(초록)은 화면에 하나
    home.position.set(victory ? 310 : 540, 1720);
    c.addChild(home);
    if (victory) {
      const more = makeButton('계속 (엔들리스)', { width: 420, height: 120, size: 36, onTap: () => { run.continueEndless(); this.mgr.go('run', { run }); } });
      more.position.set(780, 1720);
      c.addChild(more);
    }
    c.addChild(fxLayer);
    if (victory) {
      sfx.victory();
      const shower = () => { if (!c.destroyed) { this.fx.burst(Math.random() * 1080, -20, { n: 6, tex: 'star', colors: [C.goldLight, 0xffffff, C.rose], speed: 120, g: 260, dir: Math.PI / 2, spread: 1, life: 3, scale: 0.5, shrink: false }); } };
      this.timer = setInterval(shower, 250);
    } else sfx.defeat();
    cam.scale.set(0.6);
    tween(500, (_t, e) => cam.scale.set(0.6 + 0.4 * e), ease.outBack);
  }

  exit() { clearInterval(this.timer); this.fx.destroy(); }
}
