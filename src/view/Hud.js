// 상단 HUD: 내 공주 카메오 · 하트 7 · 골드 · 도움말 · 음소거 · 일차 시계
import { Container, Graphics } from 'pixi.js';
import { format } from '../core/bignum.js';
import { sfx, isMuted, setMuted } from '../core/sfx.js';
import { FINAL_DAY } from '../logic/run.js';
import { C } from './theme.js';
import { makeText, makeCameo, icon, drawIcon } from './ui.js';
import { ClockDial } from './ClockDial.js';
import { tween, ease } from './tween.js';
import { STAGE } from './layout.js';

export class Hud extends Container {
  constructor(run, fx, { onHelp, toFx = (p) => p } = {}) {
    super();
    this.run = run;
    this.fx = fx;
    this.toFx = toFx; // HUD(스테이지) 좌표 → 효과 레이어 좌표
    const bar = new Graphics()
      .rect(0, 0, STAGE.w, 122).fill({ color: 0x12081a, alpha: 0.92 })
      .rect(0, 118, STAGE.w, 3).fill({ color: C.gold, alpha: 0.8 })
      .rect(0, 123, STAGE.w, 1).fill({ color: C.goldDark, alpha: 0.8 });
    this.addChild(bar);

    this.cameo = makeCameo(`portrait:${run.princess.id}`, 40);
    this.cameo.position.set(66, 62);
    this.addChild(this.cameo);

    this.hearts = [];
    for (let k = 0; k < run.maxHearts; k++) {
      const h = new Container();
      h.position.set(140 + k * 42, 40);
      const g = drawIcon(new Graphics(), 'heart', 34, C.hp);
      h.addChild(g);
      h.g = g;
      this.addChild(h);
      this.hearts.push(h);
    }
    this.coin = icon('coin', 34);
    this.coin.position.set(140, 88);
    this.goldText = makeText('0', { size: 34, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.goldText.position.set(166, 88);
    this.gold = run.gold;
    this.addChild(this.coin, this.goldText);

    // 우측 묶음(? · 음소거 · 일차 · 시계): 가로에서는 스테이지 오른쪽 끝으로 붙인다 (세로는 오프셋 0)
    const right = new Container();
    right.position.set(STAGE.w - 1080, 0);
    this.addChild(right);

    // 음소거
    const mute = new Container();
    mute.position.set(745, 62);
    const mg = new Graphics();
    const paintMute = () => {
      mg.clear().circle(0, 0, 30).fill({ color: C.wineDeep }).stroke({ color: C.gold, width: 2 });
      drawIcon(mg, 'speaker', 34, C.goldLight);
      if (isMuted()) mg.moveTo(6, -9).lineTo(20, 9).moveTo(20, -9).lineTo(6, 9).stroke({ color: C.rose, width: 4 });
      else { mg.arc(4, 0, 9, -0.8, 0.8).stroke({ color: C.goldLight, width: 3 }); mg.arc(4, 0, 16, -0.8, 0.8).stroke({ color: C.goldLight, width: 3 }); }
    };
    paintMute();
    mute.addChild(mg);
    mute.eventMode = 'static'; mute.cursor = 'pointer';
    mute.hitArea = { contains: (x, y) => x * x + y * y < 40 * 40 };
    mute.on('pointertap', () => { setMuted(!isMuted()); paintMute(); sfx.click(); });
    right.addChild(mute);

    // 도움말 '?' (음소거 왼쪽). 전투 중에는 setHelpEnabled(false)
    const help = (this.helpBtn = new Container());
    help.position.set(665, 62);
    const hg = new Graphics().circle(0, 0, 30).fill({ color: C.wineDeep }).stroke({ color: C.gold, width: 2 });
    const hq = makeText('?', { size: 40, bold: true, fill: C.goldLight, title: true });
    help.addChild(hg, hq);
    help.eventMode = 'static'; help.cursor = 'pointer';
    help.hitArea = { contains: (x, y) => x * x + y * y < 44 * 44 };
    help.on('pointertap', () => { if (help.enabled !== false) { sfx.click(); onHelp?.(); } });
    right.addChild(help);

    this.dayText = makeText('', { size: 36, bold: true, fill: C.goldLight, anchor: [1, 0.5] });
    this.dayText.position.set(944, 44);
    this.daySub = makeText('', { size: 21, fill: C.cream, anchor: [1, 0.5] });
    this.daySub.position.set(944, 88);
    this.dial = new ClockDial(46, { labels: false });
    this.dial.position.set(1012, 62);
    right.addChild(this.dayText, this.daySub, this.dial);
    this.refresh();
  }

  setHelpEnabled(b) { this.helpBtn.enabled = b; this.helpBtn.alpha = b ? 1 : 0.35; this.helpBtn.cursor = b ? 'pointer' : 'default'; }

  refresh() {
    const r = this.run;
    this.setHearts(r.hearts);
    this.setGold(r.gold, false);
    this.dayText.text = `${r.day}일차`;
    const left = FINAL_DAY - r.day;
    this.daySub.text = r.day > FINAL_DAY ? '엔들리스' : left > 0 ? `대관식까지 ${left}일` : '자정 · 대관식';
    this.dial.setDay(Math.min(r.day, FINAL_DAY));
  }

  setHearts(n) {
    this.hearts.forEach((h, k) => { h.alpha = k < n ? 1 : 0.22; h.g.tint = k < n ? 0xffffff : 0x666666; });
  }

  /** 하트를 하나씩 깨뜨림 */
  async loseHearts(from, to) {
    for (let k = from - 1; k >= Math.max(0, to); k--) {
      const h = this.hearts[k];
      sfx.hit(0.6);
      const q = this.toFx({ x: h.x, y: h.y });
      this.fx.burst(q.x, q.y, { n: 14, tex: 'shard', colors: [C.hp, 0xff8090, 0x5a0a1a], speed: 300, g: 900, life: 0.8, scale: 0.6 });
      this.fx.shake(8);
      await tween(260, (t) => h.scale.set(1 + 0.5 * Math.sin(t * Math.PI)), ease.linear);
      h.alpha = 0.22; h.g.tint = 0x666666;
    }
  }

  /** 골드 표시 (animate=true 면 숫자가 굴러감) */
  setGold(v, animate = true) {
    const from = this.gold;
    this.gold = v;
    if (!animate || from === v) { this.goldText.text = format(v); return; }
    tween(400, (_t, e) => { this.goldText.text = format(Math.round(from + (v - from) * e)); }, ease.outQuad);
    tween(240, (t) => this.coin.scale.set(1 + 0.35 * Math.sin(t * Math.PI)), ease.linear);
  }

  goldPos() { return { x: this.coin.x, y: this.coin.y }; }
}
