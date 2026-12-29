// 전투 이벤트 배열 → 카드 연출. combat.js 는 이 파일을 모르고, 여기서만 이벤트↔연출을 매핑한다.
import { Container, Graphics } from 'pixi.js';
import { format } from '../core/bignum.js';
import { sfx } from '../core/sfx.js';
import { isTurret } from '../logic/stats.js';
import { C } from './theme.js';
import { slotPos, LAYOUT } from './layout.js';
import { CH } from './CardView.js';
import { tween, tweenTo, wait, waitReal, tweenConfig, ease } from './tween.js';

/** 전투선 가운데의 초침 시계 */
export class SecondHand extends Container {
  constructor() {
    super();
    this.layout();
    this.needle = new Container();
    const n = new Graphics()
      .poly([-3, 0, 0, -100, 3, 0]).fill({ color: C.goldLight, alpha: 0.9 })
      .circle(0, -100, 5).fill({ color: 0xffffff });
    this.needleG = n;
    n.label = 'leader'; // 초침: 행동하는 카드를 가리키는 지시선
    this.needle.addChild(n);
    this.needle.alpha = 0;
    const face = new Graphics()
      .circle(0, 0, 40).fill({ color: C.goldDark })
      .circle(0, 0, 36).fill({ color: 0x1e1030 })
      .circle(0, 0, 33).stroke({ color: C.gold, width: 2 });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      face.moveTo(Math.sin(a) * 26, -Math.cos(a) * 26).lineTo(Math.sin(a) * 31, -Math.cos(a) * 31).stroke({ color: C.goldLight, width: 2 });
    }
    const cap = new Graphics().circle(0, 0, 7).fill({ color: C.gold }).circle(0, 0, 3).fill({ color: C.wine });
    this.addChild(face, this.needle, cap);
    this.angle0 = 0;
  }

  layout() { this.position.set(540, LAYOUT.lineY); }

  /** 대상 위치(스테이지 좌표)를 가리키도록 회전 */
  async point(p, ms = 220) {
    const dx = p.x - this.x, dy = p.y - this.y;
    let to = Math.atan2(dx, -dy);
    const from = this.needle.rotation;
    while (to - from > Math.PI) to -= Math.PI * 2;
    while (to - from < -Math.PI) to += Math.PI * 2;
    const len0 = this.needleG.scale.y, len1 = Math.max(0.5, (Math.hypot(dx, dy) - 60) / 100);
    this.needle.alpha = 1;
    await tween(ms, (_t, e) => {
      this.needle.rotation = from + (to - from) * e;
      this.needleG.scale.y = len0 + (len1 - len0) * e;
    }, ease.outBack);
  }

  hide() { this.needle.alpha = 0; }
}

export class CombatPlayer {
  /**
   * @param {{views:Map<any,any>, fx:import('./fx.js').Fx, hand:SecondHand, cardLayer:Container,
   *   portraits:{A:any,B:any}, onRound?:(n:number)=>void}} o
   *   views: uid → CardView (A=플레이어, B=적), 각 뷰는 v.side ('A'|'B') 를 가진다.
   */
  constructor(o) {
    Object.assign(this, o);
    this.skip = false;
    this.current = null;
    this.hold = null;
  }

  /** 다음 이벤트 앞에서 멈춘다. 반환한 함수를 부르면 이어서 재생 */
  pause() {
    let release;
    this.hold = new Promise((r) => { release = r; });
    return () => { this.hold = null; release(); };
  }

  /** 건너뛰기: 남은 이벤트를 연출 없이 마지막 상태로만 반영한다 */
  finish(events) {
    for (const ev of events) {
      if (ev.type === 'round') { this.lastRound = ev.n; continue; }
      const t = this.views.get(ev.type === 'attack' || ev.type === 'heal' ? ev.dst : ev.id);
      if (!t) continue;
      switch (ev.type) {
        case 'attack': case 'heal': t.setStat('hp', ev.hp); break;
        case 'curse': case 'buff': t.setStat('atk', ev.atk); break;
        case 'loyalty': t.setStat('loyalty', ev.loyalty); break;
        case 'death': case 'desert': t.visible = false; break;
        case 'defect':
          t.side = ev.toSide;
          t.setStat('loyalty', ev.loyalty);
          t.setGlow(t.side === 'B' ? C.enemy : null, 0.5);
          // 이어서 새 자리로
        case 'move': {
          const p = slotPos(this.sideName(t.side), ev.row, ev.i);
          t.slotRow = ev.row; t.slotI = ev.i;
          t.position.set(p.x, p.y); t.scale.set(p.scale);
        }
      }
    }
    if (this.lastRound) this.onRound?.(this.lastRound);
    this.onEvent?.(events.at(-1));
  }

  sideName(s) { return s === 'A' ? 'player' : 'enemy'; }

  async play(events) {
    for (const [k, ev] of events.entries()) {
      if (ev.type === 'end') break;
      if (this.hold) await this.hold;
      if (this.skip) { this.finish(events.slice(k)); break; }
      await this.handle(ev);
      this.onEvent?.(ev);
    }
    if (this.hold) await this.hold; // 마지막 이벤트 중에 상세 보기를 연 경우
    if (this.current && !this.current.destroyed) { this.current.setGlow(this.current.side === 'B' ? C.enemy : null, 0.5); this.current.body.scale.set(1); }
    this.hand.hide();
  }

  async handle(ev) {
    const v = (id) => this.views.get(id);
    switch (ev.type) {
      case 'round':
        this.onRound?.(ev.n);
        sfx.tick();
        await wait(160);
        break;

      case 'move': {
        const t = v(ev.id);
        if (!t) break;
        const p = slotPos(this.sideName(t.side), ev.row, ev.i);
        t.slotRow = ev.row; t.slotI = ev.i;
        sfx.advance();
        await tweenTo(t, { x: p.x, y: p.y, 'scale.x': p.scale, 'scale.y': p.scale }, 300, ease.outBack);
        break;
      }

      case 'heal': {
        const t = v(ev.dst);
        if (!t) break;
        const tw = ev.tower ? v(ev.src) : null; // 치유탑: 탑에서 초록 빛이 아군에게 날아간다
        if (tw && !tw.destroyed) {
          const orb = new Graphics().circle(0, 0, 22).fill({ color: C.heal, alpha: 0.3 }).circle(0, 0, 10).fill({ color: 0xe8ffe8 });
          orb.position.set(tw.x, tw.y);
          this.fx.layer.addChild(orb);
          this.fx.burst(tw.x, tw.y, { n: 10, tex: 'spark', colors: [C.heal, 0xe8ffe8], speed: 160, g: -200, life: 0.7, scale: 0.5, jitter: 80 });
          tw.pulse(0.08, 240);
          sfx.heal();
          await tween(240, (_k, e) => { orb.x = tw.x + (t.x - tw.x) * e; orb.y = tw.y + (t.y - tw.y) * e - Math.sin(e * Math.PI) * 60; }, ease.inQuad);
          orb.destroy();
        }
        t.setStat('hp', ev.hp);
        this.fx.burst(t.x, t.y + 40, { n: 10, tex: 'spark', colors: [C.heal, 0xe8ffe8], speed: 120, g: -260, dir: -Math.PI / 2, spread: 1.2, life: 0.9, scale: 0.45, jitter: 120 });
        this.fx.floatText(t.x + 50, t.y - 40, `+${format(ev.amount)}`, { color: C.heal, stroke: 0x0e3a20, size: 40 });
        if (ev.src && !tw) sfx.heal();
        await wait(ev.src ? 220 : 60);
        break;
      }

      case 'turn': {
        const t = v(ev.id);
        if (!t) break;
        const prev = this.current;
        if (prev && prev !== t && !prev.destroyed) { prev.setGlow(prev.side === 'B' ? C.enemy : null, 0.5); tweenTo(prev.body, { 'scale.x': 1, 'scale.y': 1 }, 120); }
        this.current = t;
        t.setGlow(C.goldLight, 1.6);
        tweenTo(t.body, { 'scale.x': 1.03, 'scale.y': 1.03 }, 140, ease.outBack); // 1.07이면 줄 간격(8)을 넘어 이웃 줄·시계와 겹친다
        sfx.turn();
        await this.hand.point(t);
        if (ev.actions > 1 || ev.mult > 1) {
          const s = ev.mult > 1 ? `×${ev.actions}, 피해×${ev.mult.toFixed(1)}` : `×${ev.actions}`;
          this.fx.floatText(t.x, t.y - CH * 0.45, s, { color: C.goldLight, size: 34, rise: 40, ms: 700 });
        }
        break;
      }

      case 'attack': await this.attack(v(ev.src), v(ev.dst), ev); break;

      case 'curse': {
        const t = v(ev.id);
        if (!t) break;
        t.setStat('atk', ev.atk);
        sfx.curse();
        this.fx.burst(t.x - 60, t.y + 100, { n: 8, colors: [0x9a5ad0, 0x5a2a8a], speed: 90, g: -120, life: 0.7, scale: 0.6 });
        this.fx.floatText(t.x - 50, t.y + 60, `ATK ${format(ev.delta)}`, { color: 0xd7b0ff, stroke: 0x2a0a40, size: 30, rise: 50 });
        t.popStat('atk');
        break;
      }

      case 'loyalty': {
        const t = v(ev.id);
        if (!t) break;
        t.setStat('loyalty', ev.loyalty);
        sfx.loyaltyDown();
        this.fx.floatText(t.x - 40, t.y - CH * 0.35, `충성 ${format(ev.delta)}`, { color: 0xffb6d8, stroke: 0x4a0a28, size: 30, rise: 50 });
        this.fx.burst(t.x - 78, t.y - 112, { n: 6, tex: 'spark', colors: [C.rose], speed: 120, g: 100, life: 0.5, scale: 0.35 });
        await t.popStat('loyalty');
        break;
      }

      case 'defect': await this.defect(v(ev.id), ev); break;

      case 'desert': {
        const t = v(ev.id);
        if (!t) break;
        const port = this.portraits[t.side];
        sfx.desert();
        await this.fx.threadSnap(port, t);
        this.fx.floatText(t.x, t.y - 60, '탈영!', { color: 0xffb6d8, size: 44 });
        await tween(400, (_k, e) => { t.alpha = 1 - e; t.y -= 3; }, ease.inQuad);
        t.visible = false;
        break;
      }

      case 'death': await this.death(v(ev.id)); break;

      case 'buff': {
        const t = v(ev.id);
        if (!t) break;
        sfx.sacrifice();
        t.setStat('atk', ev.atk);
        this.fx.floatText(t.x - 50, t.y + 70, `+${format(ev.delta)}`, { color: 0xffc070, size: 32, rise: 50 });
        t.popStat('atk');
        await wait(60);
        break;
      }
    }
  }

  /** 공격: 예비동작(뒤로) → 돌진 → 히트스톱 → 흔들림/숫자 → 오버슈트 복귀 */
  async attack(src, dst, ev) {
    if (!src || !dst) return;
    const home = { x: src.x, y: src.y };
    const dx = dst.x - home.x, dy = dst.y - home.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;
    const ranged = src.slotRow === 'B';
    const layer = src.parent;
    layer.setChildIndex(src, layer.children.length - 1);
    // 예비동작
    await tweenTo(src, { x: home.x - ux * 22, y: home.y - uy * 22, 'body.scale.x': 1.13, 'body.scale.y': 1.13, rotation: ux * -0.06 }, 120, ease.outQuad);
    const power = Math.min(1, ev.dmg / Math.max(1, ev.maxHp));
    const impact = async () => {
      if (ev.blocked) {
        sfx.block();
        this.fx.ring(dst.x, dst.y, { color: C.goldLight, r0: 60, r1: 180, width: 14, ms: 380 });
        this.fx.burst(dst.x, dst.y, { n: 14, tex: 'dot', colors: [C.goldLight, 0xffffff], speed: 360, g: 0, life: 0.45, scale: 0.5 });
        this.fx.floatText(dst.x, dst.y - 40, '보호막!', { color: C.goldLight, size: 40 });
        dst.pulse(0.06, 200);
        return;
      }
      sfx.hit(power);
      if (power > 0.25) await waitReal(this.skip ? 0 : 40 + power * 50); // 히트스톱
      dst.setStat('hp', ev.hp);
      dst.hit(0.5 + power);
      this.fx.shake(4 + power * 26);
      const cx = dst.x - ux * 60, cy = dst.y - uy * 80;
      this.fx.burst(cx, cy, { n: 8 + Math.round(power * 14), tex: 'spark', colors: [0xffffff, C.goldLight, 0xffb090], speed: 380 + power * 300, g: 500, life: 0.5, scale: 0.5, dir: Math.atan2(uy, ux), spread: 2.2 });
      this.fx.damage(dst.x, dst.y - 30, ev.dmg, ev.maxHp);
      if (ev.duel) this.fx.floatText(src.x, src.y - 120, '결투!', { color: 0xffd0a0, size: 36, rise: 40 });
    };
    if (ranged) { // 원거리: 반동 후 금빛 화살
      await tweenTo(src, { x: home.x, y: home.y }, 70, ease.outQuad);
      if (isTurret(src.def)) sfx.cannon(); else sfx.whoosh();
      const bolt = new Graphics().circle(0, 0, 9).fill({ color: 0xffffff }).circle(0, 0, 16).fill({ color: C.goldLight, alpha: 0.4 });
      bolt.position.set(src.x, src.y);
      this.fx.layer.addChild(bolt);
      await tween(200, (_t, e) => {
        bolt.x = src.x + dx * e; bolt.y = src.y + dy * e - Math.sin(e * Math.PI) * 60;
        if (Math.random() < 0.6) this.fx.burst(bolt.x, bolt.y, { n: 1, colors: [C.goldLight], speed: 20, g: 0, life: 0.25, scale: 0.4 });
      }, ease.inQuad);
      bolt.destroy();
      await impact();
      await tweenTo(src, { 'body.scale.x': 1.07, 'body.scale.y': 1.07, rotation: 0 }, 160, ease.outBack);
    } else {
      const stop = Math.max(0, dist - CH * 0.62);
      sfx.whoosh();
      await tweenTo(src, { x: home.x + ux * stop, y: home.y + uy * stop, rotation: ux * 0.08 }, 95, ease.inCubic);
      await impact();
      await tweenTo(src, { x: home.x, y: home.y, 'body.scale.x': 1.07, 'body.scale.y': 1.07, rotation: 0 }, 240, ease.outBack);
    }
    await wait(this.skip ? 0 : 50);
  }

  /** 사망: 금이 가며 번쩍 → 금박/재 파편으로 산산조각 */
  async death(t) {
    if (!t || !t.visible) return;
    t.flashG.alpha = 1;
    const crack = new Graphics();
    crack.moveTo(-10, -100).lineTo(14, -40).lineTo(-12, 10).lineTo(18, 70).lineTo(-6, 120)
      .moveTo(14, -40).lineTo(60, -20).moveTo(-12, 10).lineTo(-60, 30)
      .stroke({ color: 0x2a1408, width: 5 });
    t.front.addChild(crack);
    await tween(160, (k) => { t.body.scale.set(1 + 0.08 * k); t.flashG.alpha = 1 - k * 0.6; }, ease.outQuad);
    sfx.death();
    this.fx.shake(14);
    const s = t.scale.x;
    this.fx.burst(t.x, t.y, { n: 26, tex: 'shard', colors: [C.ivory, C.cream, C.gold, 0x6a5a50], speed: 520, g: 1100, life: 1.0, scale: 1.2 * s, spin: 14, jitter: 120, drag: 0.6 });
    this.fx.burst(t.x, t.y, { n: 18, tex: 'dot', colors: [C.goldLight, 0x8a7a70], speed: 220, g: -60, life: 1.1, scale: 0.7, jitter: 100 });
    t.visible = false;
    await wait(this.skip ? 0 : 160);
  }

  /** 변절: 운명의 실이 끊어짐 → 뒤집기 → 반대편 빈 슬롯으로 비행 */
  async defect(t, ev) {
    if (!t) return;
    const port = this.portraits[t.side];
    sfx.defect();
    await this.fx.threadSnap(port, t);
    this.fx.floatText(t.x, t.y - 80, '변절!', { color: 0xffb6d8, stroke: 0x4a0a28, size: 50 });
    await t.flip(false, 240);
    t.side = ev.toSide;
    t.setStat('loyalty', ev.loyalty);
    t.slotRow = ev.row; t.slotI = ev.i;
    const p = slotPos(this.sideName(t.side), ev.row, ev.i);
    const sx = t.x, sy = t.y, s0 = t.scale.x;
    await tween(420, (k, e) => {
      t.x = sx + (p.x - sx) * e; t.y = sy + (p.y - sy) * e - Math.sin(k * Math.PI) * 140;
      t.scale.set(s0 + (p.scale - s0) * e + Math.sin(k * Math.PI) * 0.2);
      t.rotation = Math.sin(k * Math.PI) * 0.4;
    }, ease.inOutQuad);
    t.rotation = 0;
    await t.flip(true, 240);
    t.setGlow(t.side === 'B' ? C.enemy : null, 0.5);
    this.fx.ring(t.x, t.y, { color: C.rose, r1: 160 });
  }

  /** 스킵: 남은 연출을 초고속으로 */
  setSkip() { this.skip = true; tweenConfig.battle = 30; }
}
