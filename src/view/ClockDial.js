// FINAL_DAY(14)일 진행 시계: 7칸(공주 보석) × 2바퀴(동심원 점). 자정(XII) = 최종일 대관식 무도회
import { Container, Graphics } from 'pixi.js';
import { PRINCESSES } from '../data/princesses.js';
import { C, M } from './theme.js';
import { tween, ease } from './tween.js';
import { FINAL_DAY } from '../logic/run.js';

const LAPS = Math.ceil(FINAL_DAY / 7); // 시계 바퀴 수 (7칸씩)

/** 일차 → 각도 (7일마다 한 바퀴, 7·14일차가 꼭대기=자정) */
const dayAngle = (d) => (d / 7) * Math.PI * 2;

const FACE = 0x0f172a; // 문자판 남색

/** 문자판: 그림자, 남색 판, 놋쇠 테, 눈금, 중앙 방사 장식. 한 번만 그린다 */
function drawFace(R) {
  const g = new Graphics();
  const line = (k) => Math.max(1, R * k);
  const at = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  // 꽉 찬 원을 겹치면 부채꼴 삼각형의 이음매(3시 방향)로 아래의 밝은 색이 가는 선으로 비친다.
  // 그래서 판 아래에는 그림자만 두고, 놋쇠 테는 고리(stroke)로 그린다
  g.circle(0, R * 0.04, R * 1.09).fill({ color: M.shadow, alpha: 0.3 });
  g.circle(0, 0, R * 1.02).fill({ color: FACE });
  g.circle(0, 0, R * 1.045).stroke({ color: M.brass, width: R * 0.09 });
  g.circle(0, 0, R * 1.092).stroke({ color: M.brassEdge, width: line(0.018) });
  g.circle(0, 0, R).stroke({ color: M.brassEdge, width: line(0.018) });
  g.circle(0, 0, R * 0.955).stroke({ color: C.goldLight, width: line(0.008), alpha: 0.45 });
  // 바퀴 안내선 (일차 점이 올라가는 원)
  for (let lap = 0; lap < LAPS; lap++) g.circle(0, 0, R * (0.5 + lap * 0.16)).stroke({ color: C.goldLight, width: line(0.005), alpha: 0.14 });
  // 눈금: 보석 자리(4칸마다)는 비운다
  for (let k = 0; k < 28; k++) {
    if (k % 4 === 0) continue;
    const a = (k / 28) * Math.PI * 2;
    g.moveTo(...at(a, R * 0.89)).lineTo(...at(a, R * 0.93)).stroke({ color: C.goldLight, width: line(0.01), alpha: 0.4 });
  }
  // 중앙 방사 장식: 7개의 마름모가 각 보석을 가리킨다
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2, side = 0.16;
    g.poly([...at(a, R * 0.13), ...at(a - side, R * 0.23), ...at(a, R * 0.4), ...at(a + side, R * 0.23)]).fill({ color: M.brass, alpha: 0.2 });
  }
  return g;
}

export class ClockDial extends Container {
  /** @param {number} R 반지름 */
  constructor(R) {
    super();
    this.R = R;
    this.day = 0;
    this.addChild(drawFace(R));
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
    // 7 보석 (공주 색): 놋쇠 받침에 물린 둥근 보석. 어느 각도에서도 같은 모양이라 돌리지 않는다
    this.gems = [];
    PRINCESSES.forEach((pr, p) => {
      const a = dayAngle(p + 1), rr = R * 0.84;
      const gem = new Graphics()
        .circle(0, 0, R * 0.092).fill({ color: M.brassEdge })
        .circle(0, 0, R * 0.08).fill({ color: M.brass })
        .circle(0, 0, R * 0.058).fill({ color: pr.deep })
        .circle(0, 0, R * 0.044).fill({ color: pr.color });
      gem.position.set(Math.sin(a) * rr, -Math.cos(a) * rr);
      this.addChild(gem);
      this.gems.push(gem);
    });
    // 자정 왕관 표시 (좌우 대칭, 테 위에 얹힌다)
    const crown = new Graphics()
      .poly([-1, 0.55, -1.1, -0.6, -0.5, -0.05, 0, -0.9, 0.5, -0.05, 1.1, -0.6, 1, 0.55].map((v) => v * R * 0.09))
      .fill({ color: C.goldLight })
      .stroke({ color: M.brassEdge, width: Math.max(1, R * 0.012), join: 'round' });
    crown.y = -R * 1.05;
    this.addChild(crown);
    this.crown = crown;
    // 바늘: 끝이 보석 바로 앞에서 멈춘다
    this.hand = new Graphics()
      .poly([-R * 0.035, 0, 0, -R * 0.74, R * 0.035, 0, 0, R * 0.14])
      .fill({ color: C.goldLight })
      .stroke({ color: M.brassEdge, width: Math.max(1, R * 0.01), join: 'round' })
      .circle(0, 0, R * 0.08).fill({ color: M.brassEdge })
      .circle(0, 0, R * 0.066).fill({ color: M.brass })
      .circle(0, 0, R * 0.028).fill({ color: FACE });
    this.addChild(this.hand);
    this.setDay(0);
  }

  _paintDots(day) {
    this.dots.forEach((dot, k) => {
      const d = k + 1, r = this.R * (d === day ? 0.05 : 0.032);
      dot.clear().circle(0, 0, r).fill({ color: d < day ? M.brass : d === day ? 0xffffff : 0x3a4a72 });
      if (d === day) dot.circle(0, 0, r * 1.6).stroke({ color: C.goldLight, width: Math.max(1, this.R * 0.008), alpha: 0.8 });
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
