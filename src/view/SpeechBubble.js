// 공주 말풍선: 양피지 + 금 테두리 + 초상 쪽을 가리키는 꼬리. 진영(side)마다 큐, 동시에 최대 1개.
// 글자가 타자기처럼 나오고(≈25ms/자) → 잠시 머물고 → 사라진다. 모든 대기는 tween.js 의 wait/tween 이라 배속을 따른다.
import { Container, Graphics } from 'pixi.js';
import { C } from './theme.js';
import { makeText } from './ui.js';
import { tween, wait, tweenConfig, ease } from './tween.js';

const TYPE_MS = 25;
const TRIGGER_GAP = 4000; // 같은 진영의 전투 중 대사 최소 간격(ms, 배속 반영)

/** 15자 넘으면 공백(없으면 가운데)에서 두 줄로 나눈다 */
export function breakLines(text) {
  if (text.length <= 15) return text;
  const mid = text.length / 2;
  let at = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
  if (at < 0) at = Math.ceil(mid);
  return `${text.slice(0, at).trimEnd()}\n${text.slice(at).trimStart()}`;
}

function makeBubble(full) {
  const c = new Container();
  const probe = makeText(full, { size: 27, bold: true, fill: C.ink, anchor: [0, 0.5], lineHeight: 33, align: 'left' });
  const w = Math.max(190, Math.ceil(probe.width) + 60), h = Math.ceil(probe.height) + 26;
  probe.destroy();
  const g = new Graphics();
  g.roundRect(5, 7, w, h, 22).fill({ color: 0x000000, alpha: 0.35 });
  g.poly([4, h / 2 - 12, -26, h / 2 + 2, 4, h / 2 + 14]).fill({ color: C.goldDark }); // 꼬리 테두리
  g.roundRect(0, 0, w, h, 22).fill({ color: C.goldDark });
  g.roundRect(3, 3, w - 6, h - 6, 19).fill({ color: C.gold });
  g.roundRect(6, 6, w - 12, h - 12, 16).fill({ color: 0xfbf3e0 });
  g.poly([7, h / 2 - 9, -20, h / 2 + 2, 7, h / 2 + 11]).fill({ color: 0xfbf3e0 }); // 꼬리 속
  g.roundRect(11, 11, w - 22, h - 22, 12).stroke({ color: C.gold, width: 1.2, alpha: 0.55 });
  for (const [x, y] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) g.circle(x, y, 2.5).fill({ color: C.gold });
  const label = makeText('', { size: 27, bold: true, fill: C.ink, anchor: [0, 0.5], lineHeight: 33, align: 'left' });
  label.position.set(30, h / 2);
  c.addChild(g, label);
  c.label = label;
  c.bw = w; c.bh = h;
  return c;
}

export class Dialogue {
  /** @param {Container} layer @param {{player:{x:number,y:number}, enemy:{x:number,y:number}}} anchors 꼬리 끝(초상 옆) 좌표 */
  constructor(layer, anchors, cover = {}) {
    this.layer = layer;
    this.anchors = anchors;
    /** side → () => 말풍선이 떠 있는 동안 숨길 객체들 */
    this.cover = cover;
    this.epoch = 0;
    this.chain = { player: Promise.resolve(), enemy: Promise.resolve() };
    this.busy = { player: 0, enemy: 0 };
    this.lastAt = { player: -1e9, enemy: -1e9 };
  }

  /** 큐에 넣고, 이 말풍선이 완전히 사라지면 resolve */
  say(side, text, { hold = 1600 } = {}) {
    if (!text) return Promise.resolve();
    const epoch = this.epoch;
    this.busy[side]++;
    const run = this.chain[side].then(() => (epoch === this.epoch ? this.show(side, text, hold, epoch) : null))
      .catch(() => {})
      .then(() => { this.busy[side]--; });
    this.chain[side] = run;
    return run;
  }

  /** 전투 중 가끔 하는 대사: 그 진영이 말하는 중이거나 최근에 말했으면 무시 */
  trigger(side, text, opts) {
    const now = performance.now();
    if (this.busy[side] > 0 || now - this.lastAt[side] < TRIGGER_GAP / tweenConfig.speed) return;
    this.say(side, text, opts);
  }

  /** 떠 있는 말풍선을 빠르게 치우고 큐를 비운다 */
  flush() {
    this.epoch++;
    return Promise.all([this.chain.player, this.chain.enemy]);
  }

  async show(side, text, hold, epoch) {
    const full = breakLines(text);
    const b = makeBubble(full);
    const a = this.anchors[side];
    b.position.set(a.x, a.y - b.bh / 2);
    b.alpha = 0;
    this.layer.addChild(b);
    this.lastAt[side] = performance.now();
    const alive = () => epoch === this.epoch && !b.destroyed;
    const hidden = (this.cover[side]?.() ?? []).filter((o) => o && !o.destroyed);
    const alpha0 = hidden.map((o) => o.alpha);
    // 교차 페이드는 잠깐이라도 둘이 겹쳐 보인다 → 자리를 먼저 비우고 나서 말풍선을 띄운다
    if (hidden.length) await tween(100, (_t, e) => { hidden.forEach((o, k) => { if (!o.destroyed) o.alpha = alpha0[k] * (1 - e); }); }, ease.linear);
    await tween(160, (_t, e) => { b.alpha = e; b.x = a.x - 10 * (1 - e); }, ease.outCubic);
    for (let i = 1; i <= full.length && alive(); i++) {
      b.label.text = full.slice(0, i);
      await wait(TYPE_MS);
    }
    if (alive()) b.label.text = full;
    for (let t = 0; t < hold && alive(); t += 80) await wait(80); // flush 로 중단 가능
    const fast = !alive();
    const from = b.alpha;
    await tween(fast ? 110 : 240, (_t, e) => { b.alpha = from * (1 - e); }, ease.linear);
    b.destroy({ children: true });
    // 말풍선이 다 사라진 뒤에 가렸던 요소를 되살린다
    if (hidden.length) await tween(fast ? 80 : 140, (_t, e) => { hidden.forEach((o, k) => { if (!o.destroyed) o.alpha = alpha0[k] * e; }); }, ease.linear);
    hidden.forEach((o, k) => { if (!o.destroyed) o.alpha = alpha0[k]; });
  }
}
