// 상단 HUD: 왼쪽 나(카메오, 하트 7, 골드), 가운데 일차 시계와 도움말, 음소거, 오른쪽 적(RunScene 이 올린다)
import { Container, Graphics } from 'pixi.js';
import { format } from '../core/bignum.js';
import { sfx, isMuted, setMuted } from '../core/sfx.js';
import { FINAL_DAY, reignDate } from '../logic/run.js';
import { C, M } from './theme.js';
import { makeText, makeCameo, icon, drawIcon } from './ui.js';
import { ClockDial } from './ClockDial.js';
import { tween, ease } from './tween.js';
import { V, HUD_H } from './layout.js';

/** HUD 배치 (스테이지 좌표). 적 정보(RunScene)와 말풍선도 이 값을 따른다 */
export const HUD = {
  h: HUD_H,                        // 놋쇠 띠까지의 높이
  me: { x: 66, y: 80 },            // 내 초상
  foe: { x: 1014, y: 80 },         // 적 초상
  foeText: { right: 950, w: 262 }, // 적 이름, 패시브 (왼쪽 끝 688)
};

/** 왼쪽 정보는 화면 왼쪽 끝, 적 정보는 오른쪽 끝에 붙인다. 객체를 그대로 고쳐서 말풍선, 전투 연출도 같은 값을 본다 */
function layoutHud() { HUD.me.x = V.left + 66; HUD.foe.x = V.right - 66; HUD.foeText.right = V.right - 130; }

const HIT_R = 62;                  // 버튼 터치 지름 124

/** 도움말 '?' 원 버튼 (HUD와 타이틀이 같이 쓴다). enabled=false 면 누름 무시 */
export function makeHelpButton(onTap) {
  const help = new Container();
  const hg = new Graphics().circle(0, 5, 36).fill({ color: 0x18233f }).circle(0, 0, 36).fill({ color: 0x26365c });
  help.addChild(hg, makeText('?', { size: 40, fill: 0xffffff }));
  help.eventMode = 'static'; help.cursor = 'pointer';
  help.hitArea = { contains: (x, y) => x * x + y * y < HIT_R * HIT_R };
  help.on('pointertap', () => { if (help.enabled !== false) { sfx.click(); onTap?.(); } });
  return help;
}

/** 음소거 원 버튼 (HUD, 타이틀, 결과 화면이 같이 쓴다) */
export function makeMuteButton() {
  const mute = new Container();
  const mg = new Graphics();
  const paint = () => {
    mg.clear().circle(0, 5, 36).fill({ color: 0x18233f }).circle(0, 0, 36).fill({ color: 0x26365c }); // 받침 원 버튼
    drawIcon(mg, 'speaker', 34, 0xffffff);
    if (isMuted()) mg.moveTo(6, -9).lineTo(20, 9).moveTo(20, -9).lineTo(6, 9).stroke({ color: C.rose, width: 4 });
    else { mg.arc(4, 0, 9, -0.8, 0.8).stroke({ color: 0xffffff, width: 3 }); mg.arc(4, 0, 16, -0.8, 0.8).stroke({ color: 0xffffff, width: 3 }); }
  };
  paint();
  mute.addChild(mg);
  mute.eventMode = 'static'; mute.cursor = 'pointer';
  mute.hitArea = { contains: (x, y) => x * x + y * y < HIT_R * HIT_R };
  mute.on('pointertap', () => { setMuted(!isMuted()); paint(); sfx.click(); });
  return mute;
}

export class Hud extends Container {
  constructor(run, fx, { onHelp } = {}) {
    super();
    this.run = run;
    this.fx = fx;
    this.bar = new Graphics();
    this.addChild(this.bar);

    this.cameo = makeCameo(`portrait:${run.princess.id}`, 40);
    this.addChild(this.cameo);

    this.hearts = [];
    for (let k = 0; k < run.maxHearts; k++) {
      const h = new Container();
      const g = drawIcon(new Graphics(), 'heart', 32, C.hp);
      h.addChild(g);
      h.g = g;
      this.addChild(h);
      this.hearts.push(h);
    }
    this.coin = icon('coin', 34);
    this.goldText = makeText('0', { size: 34, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.gold = run.gold;
    this.addChild(this.coin, this.goldText);

    const mute = makeMuteButton();
    mute.position.set(602, 126);
    this.addChild(mute);

    // 도움말 '?' (음소거 왼쪽, 중심 간격 124 = 터치 지름). 전투 중에는 setHelpEnabled(false)
    const help = (this.helpBtn = makeHelpButton(() => onHelp?.()));
    help.position.set(478, 126);
    this.addChild(help);

    this.dayText = makeText('', { size: 32, bold: true, fill: C.goldLight, anchor: [0, 0.5] });
    this.dayText.position.set(508, 24);
    this.daySub = makeText('', { size: 20, fill: C.cream, anchor: [0, 0.5] });
    this.daySub.position.set(508, 54);
    this.dial = new ClockDial(28, { labels: false });
    this.dial.position.set(466, 38);
    this.addChild(this.dayText, this.daySub, this.dial);
    this.layout();
    this.refresh();
  }

  /** 왼쪽 앵커: 초상, 하트, 골드 / 가운데: 일차, 버튼(고정) / 띠: 화면 폭 전체 */
  layout() {
    layoutHud();
    const x = V.left;
    this.bar.clear()
      .rect(x, 0, V.W, HUD.h - 8).fill({ color: 0x0f172a })
      .rect(x, HUD.h - 8, V.W, 5).fill({ color: M.brass }) // 매트 놋쇠 띠 + 아래 그림자 1단
      .rect(x, HUD.h - 3, V.W, 3).fill({ color: M.brassEdge });
    this.cameo.position.set(HUD.me.x, HUD.me.y);
    this.hearts.forEach((h, k) => h.position.set(x + 140 + k * 36, 58));
    this.coin.position.set(x + 140, 108);
    this.goldText.position.set(x + 166, 108);
  }

  setHelpEnabled(b) { this.helpBtn.enabled = b; this.helpBtn.alpha = b ? 1 : 0.35; this.helpBtn.cursor = b ? 'pointer' : 'default'; }

  refresh() {
    const r = this.run;
    this.setHearts(r.hearts);
    this.setGold(r.gold, false);
    this.dayText.text = `${r.day}일차`;
    const left = FINAL_DAY - r.day;
    const reign = r.day > FINAL_DAY ? reignDate(r.day) : null;
    this.daySub.text = reign ? `재위 ${reign.year}년 ${reign.dayInYear}일` : left > 0 ? `대관식까지 ${left}일` : '자정, 대관식';
    this.dial.setDay(Math.min(r.day, FINAL_DAY));
  }

  setHearts(n) {
    this.hearts.forEach((h, k) => { h.alpha = k < n ? 1 : 0.22; h.g.tint = k < n ? 0xffffff : 0x666666; });
  }

  /** 하트를 하나씩 깨뜨림 */
  async loseHearts(from, to) {
    for (let k = from - 1; k >= Math.max(0, to); k--) {
      const h = this.hearts[k];
      sfx.heartbreak();
      this.fx.burst(h.x, h.y, { n: 14, tex: 'shard', colors: [C.hp, 0xff8090, 0x5a0a1a], speed: 300, g: 900, life: 0.8, scale: 0.6 });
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
