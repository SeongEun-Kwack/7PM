// FINAL_DAY(14)일 진행 시계: 7칸(공주 보석) × 2바퀴(동심원 점). 자정(XII) = 최종일 대관식 무도회
import { Container, Graphics } from 'pixi.js';
import { PRINCESSES } from '../data/princesses.js';
import { C } from './theme.js';
import { tween, ease } from './tween.js';
import { FINAL_DAY } from '../logic/run.js';

const LAPS = Math.ceil(FINAL_DAY / 7); // 시계 바퀴 수 (7칸씩)

/** 일차 → 각도 (7일마다 한 바퀴, 7·14일차가 꼭대기=자정) */
export const dayAngle = (d) => (d / 7) * Math.PI * 2;

export class ClockDial extends Container {
  /** @param {number} R 반지름 */
  constructor(R) {
    super();
    this.R = R;
    this.day = 0;
    const g = new Graphics();
    // 바깥 금 테 + 문자판
    g.circle(0, 0, R + R * 0.08).fill({ color: C.goldDark });
    g.circle(0, 0, R + R * 0.05).fill({ color: C.gold });
    g.circle(0, 0, R).fill({ color: 0x1e1030 });
    g.circle(0, 0, R * 0.96).stroke({ color: C.goldLight, width: Math.max(1, R * 0.012), alpha: 0.7 });
    // 로코코 꽃잎 장식
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      g.ellipse(Math.sin(a) * R * 0.45, -Math.cos(a) * R * 0.45, R * 0.04, R * 0.1).fill({ color: C.gold, alpha: 0.18 });
    }
    this.addChild(g);
    // LAPS바퀴 × 7칸 점
    this.dots = [];
    for (let lap = 0; lap < LAPS; lap++) {
      for (let p = 0; p < 7; p++) {
        const d = lap * 7 + p + 1;
        const a = dayAngle(d), rr = R * (0.5 + lap * 0.16);
        const dot = new Graphics();
        dot.position.set(Math.sin(a) * rr, -Math.cos(a) * rr);
        this.addChild(dot);
        this.dots.push(dot);
      }
    }
    // 7 보석 (공주 색)
    this.gems = [];
    PRINCESSES.forEach((pr, p) => {
      const a = dayAngle(p + 1), rr = R * 0.84;
      const gem = new Graphics().star(0, 0, 4, R * 0.085, R * 0.04).fill({ color: pr.color }).stroke({ color: C.goldLight, width: Math.max(1, R * 0.015) });
      gem.position.set(Math.sin(a) * rr, -Math.cos(a) * rr);
      gem.rotation = a;
      this.addChild(gem);
      this.gems.push(gem);
    });
    // 자정 왕관 표시
    const crown = new Graphics().poly([-1, 0.4, -1, -0.5, -0.5, 0, 0, -0.8, 0.5, 0, 1, -0.5, 1, 0.4].map((v) => v * R * 0.09)).fill({ color: C.goldLight });
    crown.y = -R * 0.98 - R * 0.06;
    this.addChild(crown);
    this.crown = crown;
    // 바늘
    this.hand = new Graphics()
      .poly([-R * 0.035, 0, 0, -R * 0.78, R * 0.035, 0, 0, R * 0.12]).fill({ color: C.goldLight }).stroke({ color: C.goldDark, width: Math.max(1, R * 0.012) })
      .circle(0, 0, R * 0.07).fill({ color: C.gold }).circle(0, 0, R * 0.03).fill({ color: C.wine });
    this.addChild(this.hand);
    this.setDay(0);
  }

  _paintDots(day) {
    this.dots.forEach((dot, k) => {
      const d = k + 1, r = this.R * (d === day ? 0.05 : 0.032);
      dot.clear().circle(0, 0, r).fill({ color: d < day ? C.gold : d === day ? 0xffffff : 0x4a3a5a });
      if (d === day) dot.circle(0, 0, r * 1.8).stroke({ color: C.goldLight, width: 2, alpha: 0.7 });
    });
  }

  setDay(day) {
    this.day = day;
    this.hand.rotation = dayAngle(day);
    this._paintDots(day);
  }

  /** 바늘을 to 일차로 돌린다 (중간 일차마다 째깍) */
  async animateTo(day, ms = 900, onTick) {
    const from = this.hand.rotation, to = dayAngle(day);
    this._paintDots(day - 1);
    let lastStep = -1;
    await tween(ms, (_t, e) => {
      this.hand.rotation = from + (to - from) * e;
      const step = Math.floor(e * 6);
      if (step !== lastStep) { lastStep = step; onTick?.(); }
    }, ease.outElastic);
    this.setDay(day);
  }
}

/** 바늘이 laps 바퀴 + 목표까지 돈다. 가속→감속, 끝에 살짝 넘어갔다 제자리 */
ClockDial.prototype.spinToRival = async function spinToRival(princessIdOrIndex, { laps = 1, ms = 850, onTick } = {}) {
  const idx = typeof princessIdOrIndex === 'number' ? princessIdOrIndex : PRINCESSES.findIndex((p) => p.id === princessIdOrIndex);
  const target = idx >= 0 ? dayAngle(idx + 1) : Math.PI * 2; // 보스 = 12시(왕관)
  const TAU = Math.PI * 2, over = 0.14;
  const from = this.hand.rotation;
  const total = laps * TAU + ((((target - from) % TAU) + TAU) % TAU);
  let last = -1;
  const tick = (ang) => { const k = Math.floor((ang - from) / (TAU / 12)); if (k !== last) { last = k; onTick?.(); } };
  await tween(ms, (_t, e) => { const a = from + (total + over) * e; this.hand.rotation = a; tick(a); }, (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2));
  const end = from + total;
  await tween(220, (_t, e) => { this.hand.rotation = end + over * (1 - e); }, ease.outBack);
  this.hand.rotation = end;
  this.landed = true;
  this.glow(idx);
};

/** 보석(없으면 왕관)을 빛나게 한다: 후광 + 맥동 */
ClockDial.prototype.glow = function glow(idx) {
  const t = idx >= 0 ? this.gems[idx] : this.crown;
  const ring = new Graphics().circle(0, 0, this.R * 0.17).fill({ color: C.goldLight, alpha: 0.35 }).circle(0, 0, this.R * 0.17).stroke({ color: 0xffffff, width: 3, alpha: 0.9 });
  ring.position.set(t.x, t.y);
  this.addChildAt(ring, this.getChildIndex(t));
  const base = t.scale.x;
  tween(520, (_t, e) => { if (t.destroyed || ring.destroyed) return; const k = Math.sin(e * Math.PI); t.scale.set(base * (1 + 0.6 * k)); ring.alpha = 0.6 + 0.4 * k; ring.scale.set(1 + 0.5 * e); }, ease.linear).then(() => { if (!t.destroyed) t.scale.set(base); });
};
