// 상단 HUD: 내 공주 카메오 · 하트 7 · 골드 · 도움말 · 설정 · 일차 시계
import { Container, Graphics } from 'pixi.js';
import { format } from '../core/bignum.js';
import { sfx } from '../core/sfx.js';
import { FINAL_DAY } from '../logic/run.js';
import { C } from './theme.js';
import { makeText, makeCameo, icon, drawIcon } from './ui.js';
import { ClockDial } from './ClockDial.js';
import { tween, ease } from './tween.js';
import { onView } from './layout.js';

export class Hud extends Container {
  constructor(run, fx, { onHelp, onSettings, toFx = (p) => p } = {}) {
    super();
    this.run = run;
    this.fx = fx;
    this.toFx = toFx; // HUD(스테이지) 좌표 → 효과 레이어 좌표
    // 외곽 앵커: 띠는 가시 영역 폭 전체, 왼쪽 묶음(카메오·하트·골드)은 왼쪽 끝, 오른쪽 묶음은 오른쪽 끝, 전체는 위쪽 끝
    const bar = (this.bar = new Graphics());
    const left = (this.left = new Container());
    this.addChild(bar, left);

    this.cameo = makeCameo(`portrait:${run.princess.id}`, 40);
    this.cameo.position.set(66, 62);
    left.addChild(this.cameo);

    this.hearts = [];
    for (let k = 0; k < run.maxHearts; k++) {
      const h = new Container();
      h.position.set(140 + k * 42, 40);
      const g = drawIcon(new Graphics(), 'heart', 34, C.hp);
      h.addChild(g);
      h.g = g;
      left.addChild(h);
      this.hearts.push(h);
    }
    this.coin = icon('coin', 34);
    this.coin.position.set(140, 88);
    this.goldText = makeText('0', { size: 34, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.goldText.position.set(166, 88);
    this.gold = run.gold;
    left.addChild(this.coin, this.goldText);

    // 우측 묶음(? · ⚙ · 일차 · 시계): 세로 1080 폭 기준으로 저작, 가시 영역 오른쪽 끝에 붙인다
    const right = (this.right = new Container());
    this.addChild(right);

    // 설정 ⚙ (음소거는 설정 메뉴로 이동). 전투 중에도 열 수 있다
    const gear = new Container();
    gear.position.set(745, 62);
    const gg = new Graphics().circle(0, 0, 30).fill({ color: C.wineDeep }).stroke({ color: C.gold, width: 2 });
    drawIcon(gg, 'gear', 40, C.goldLight);
    gear.addChild(gg);
    gear.eventMode = 'static'; gear.cursor = 'pointer';
    gear.hitArea = { contains: (x, y) => x * x + y * y < 44 * 44 };
    gear.on('pointertap', () => { sfx.click(); onSettings?.(); });
    right.addChild(gear);

    // 도움말 '?' (⚙ 왼쪽). 전투 중에는 setHelpEnabled(false)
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
    onView((v) => { if (!this.destroyed) this.relayout(v); });
  }

  /** 가시 영역(스테이지 좌표)에 맞춰 가장자리로 다시 붙인다 */
  relayout(v) {
    this.y = v.y;
    this.bar.clear()
      .rect(v.x, 0, v.w, 122).fill({ color: 0x12081a, alpha: 0.92 })
      .rect(v.x, 118, v.w, 3).fill({ color: C.gold, alpha: 0.8 })
      .rect(v.x, 123, v.w, 1).fill({ color: C.goldDark, alpha: 0.8 });
    this.left.x = v.x;
    this.right.x = v.x + v.w - 1080;
  }

  /** HUD 안의 점(왼쪽 묶음 좌표) → 스테이지 좌표 */
  leftPos(x, y) { return { x: this.left.x + x, y: this.y + y }; }
  cameoPos() { return this.leftPos(this.cameo.x, this.cameo.y); }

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
      const q = this.toFx(this.leftPos(h.x, h.y));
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

  goldPos() { return this.leftPos(this.coin.x, this.coin.y); }
}
