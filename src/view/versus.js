// 대전 상대 결정 연출: 위에 상대, 아래에 나. 큰 초상이 양옆에서 부딪치고 VS 가 찍힌 뒤 대사를 주고받는다.
// 선택 창 좌표(1080×1920)로 짠다. 넓은 화면의 좌우는 그림 바탕색과 속도선으로 채운다.
import { ColorMatrixFilter, Container, Graphics, Sprite, Ticker } from 'pixi.js';
import { getTexture } from '../assets/AssetLoader.js';
import { sfx } from '../core/sfx.js';
import { C, DUO, M } from './theme.js';
import { makeText, fitText, flatSlab, shadeNum } from './ui.js';
import { modal } from './overlays.js';
import { breakLines } from './SpeechBubble.js';
import { Fx } from './fx.js';
import { V } from './layout.js';
import { tween, tweenTo, tweenConfig, wait, ease } from './tween.js';

const TOP = 230, MID = 960, BOT = 1690;   // 두 칸의 세로 범위 (가운데에서 만난다)
const X0 = -400, X1 = 1480;               // 가장 넓은 화면(3:4)보다 넉넉하게
const slope = (y, x) => y - (x - 540) * 0.15; // 오른쪽이 올라가는 사선
const PW = 1000;                          // 초상 폭

/** 초상 그림의 바탕색 */
function backdropOf(tex) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const ctx = c.getContext('2d'), src = tex.source.resource;
  ctx.drawImage(src, src.width * 0.02, src.height * 0.5, 4, 4, 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return (r << 16) | (g << 8) | b;
}

/** 한쪽 칸: 사선으로 자른 바탕 + 속도선 + 큰 초상. foe 는 위 칸 오른쪽, 나는 아래 칸 왼쪽 */
function makeSide(id, foe, tint) {
  const c = new Container(), y0 = foe ? TOP : MID, y1 = foe ? MID : BOT;
  const poly = [X0, slope(y0, X0), X1, slope(y0, X1), X1, slope(y1, X1), X0, slope(y1, X0)];
  const tex = getTexture(`portrait:${id}`), color = backdropOf(tex);
  const art = new Container();
  art.addChild(new Graphics().poly(poly).fill({ color }));
  const s = new Sprite(tex), k = PW / tex.width;
  s.anchor.set(0.5, 0.42); // 눈높이
  s.scale.set(k);
  s.position.set(foe ? 700 : 380, y0 + (foe ? 415 : 445));
  art.addChild(s);
  // 속도선: 칸 바깥쪽 가장자리에만 흐른다
  const lines = [];
  for (let i = 0; i < 14; i++) {
    const g = new Graphics().poly([0, 0, 520, -5, 520, 5]).fill({ color: 0xffffff, alpha: 0.32 });
    g.rotation = -0.149;
    g.x = X0 + ((i * 977) % (X1 - X0));
    g.base = y0 + 60 + ((i * 311) % (y1 - y0 - 120));
    g.v = (foe ? -1 : 1) * (1500 + ((i * 53) % 7) * 160);
    if (!foe) g.scale.x = -1;
    lines.push(g);
    art.addChildAt(g, 1);
  }
  const mask = new Graphics().poly(poly).fill(0xffffff);
  art.mask = mask;
  if (tint != null) art.tint = tint;
  // 놋쇠 테 (바깥 변)
  const ye = foe ? TOP : BOT;
  const edge = new Graphics().moveTo(X0, slope(ye, X0)).lineTo(X1, slope(ye, X1)).stroke({ color: M.brassEdge, width: 22 })
    .moveTo(X0, slope(ye, X0)).lineTo(X1, slope(ye, X1)).stroke({ color: M.brass, width: 14 });
  c.addChild(art, mask, edge);
  c.art = s;
  /** 진 쪽: 그림을 회색으로 (k 0~1) */
  c.gray = (k) => {
    if (!art.filters) { const f = new ColorMatrixFilter(); f.desaturate(); f.resolution = 'inherit'; art.filters = [f]; }
    art.filters[0].alpha = k;
    s.alpha = 1 - 0.25 * k;
  };
  c.run = (dt) => {
    for (const g of lines) {
      g.x += g.v * dt;
      if (g.x < X0 - 600) g.x = X1 + 100; else if (g.x > X1 + 600) g.x = X0 - 100;
      g.y = slope(g.base, g.x);
    }
  };
  c.run(0);
  return c;
}

/** 이름표: 작은 칭호 위에 큰 이름 */
function namePlate(title, name, x, y, right) {
  const c = new Container(), ax = right ? 1 : 0;
  const t = makeText(title, { size: 34, fill: C.goldLight, stroke: 0x12081a, strokeWidth: 7, anchor: [ax, 0.5] });
  const n = makeText(name, { size: 76, fill: 0xffffff, stroke: 0x12081a, strokeWidth: 12, anchor: [ax, 0.5] });
  fitText(n, 400);
  n.y = 62;
  c.addChild(t, n);
  c.position.set(x, y);
  return c;
}

/** 대사판: 글자가 타자기처럼 나온다 */
function linePlate(text, x, y, right, color) {
  const full = breakLines(text), c = new Container();
  const probe = makeText(full, { size: 42, lineHeight: 54 });
  const w = Math.max(420, probe.width + 90), h = probe.height + 48;
  probe.destroy();
  const t = makeText('', { size: 42, fill: 0xffffff, lineHeight: 54, align: 'left', anchor: [0, 0.5] });
  t.x = -w / 2 + 50;
  const bar = new Graphics().roundRect(-w / 2 + 16, -h / 2 + 16, 10, h - 32, 5).fill({ color });
  c.addChild(flatSlab(w, h, { color: DUO.surface[1], r: 26, alpha: 0.94 }), bar, t);
  c.position.set(right ? x - w / 2 : x + w / 2, y);
  c.alpha = 0;
  c.type = async () => {
    const dx = right ? 60 : -60, bx = c.x;
    void tween(140, (_t, e) => { c.alpha = e; c.x = bx + dx * (1 - e); }, ease.outCubic);
    for (let i = 1; i <= full.length; i++) { t.text = full.slice(0, i); await wait(28); }
  };
  return c;
}

/** VS 원판: 시계 눈금을 두른 놋쇠 원 */
function vsBadge() {
  const c = new Container(), dial = new Graphics();
  dial.circle(0, 8, 142).fill({ color: 0x000000, alpha: 0.35 }).circle(0, 0, 142).fill({ color: M.brassEdge }).circle(0, 0, 134).fill({ color: M.brass })
    .circle(0, 0, 114).fill({ color: 0x0f172a });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, r = k % 3 ? 98 : 92;
    dial.moveTo(Math.sin(a) * r, -Math.cos(a) * r).lineTo(Math.sin(a) * 108, -Math.cos(a) * 108).stroke({ color: C.goldLight, width: k % 3 ? 4 : 8 });
  }
  const t = makeText('VS', { size: 128, fill: C.goldLight, stroke: 0x5a1030, strokeWidth: 14 });
  c.dial = dial;
  c.addChild(dial, t);
  return c;
}

/** 이긴 쪽 이름표 옆 '승리', 진 쪽 '패배' 도장 */
function resultTag(win, x, y, right) {
  const c = new Container();
  const t = makeText(win ? '승리' : '패배', { size: 44, fill: win ? M.brassText : 0xe8e4ee });
  const w = t.width + 56;
  c.addChild(flatSlab(w, 70, { color: win ? M.brass : 0x4a4458, r: 35 }), t);
  c.position.set(right ? x - w / 2 : x + w / 2, y);
  return c;
}

/**
 * 시작 대전과 같은 화면. winner 가 있으면 결과 화면: 이긴 쪽이 먼저 말하고, 진 쪽은 회색이 된다.
 * @param {Container} layer 선택 창 레이어
 * @param {{winner?:'me'|'foe', me:{id:string,title:string,name:string,line:string,color:number}, foe:{id:string,title:string,name:string,line:string,color:number,tint?:number}}} o
 */
export async function showVersus(layer, { me, foe, winner }) {
  const m = modal(layer, { dim: 0.86 });
  const stage = new Container(); // 부딪칠 때 이 안쪽만 흔들린다
  m.addChild(stage);
  const half = V.W / V.overlay.scale / 2, L = 540 - half + 44, R = 540 + half - 44;
  const a = makeSide(foe.id, true, foe.tint), b = makeSide(me.id, false);
  a.addChild(namePlate(foe.title, foe.name, L, 420, false));
  b.addChild(namePlate(me.title, me.name, R, 1150, true));
  const seam = new Graphics().moveTo(X0, slope(MID, X0)).lineTo(X1, slope(MID, X1)).stroke({ color: M.brassEdge, width: 26 })
    .moveTo(X0, slope(MID, X0)).lineTo(X1, slope(MID, X1)).stroke({ color: M.brass, width: 16 });
  seam.visible = false;
  const vs = vsBadge();
  vs.position.set(540, MID);
  vs.visible = false;
  const la = linePlate(foe.line, L, 765, false, foe.color), lb = linePlate(me.line, R, 1530, true, me.color);
  const fxLayer = new Container();
  stage.addChild(a, b, seam, vs, la, lb, fxLayer);
  const tags = [];
  if (winner) { // 이름표 위에 승패 도장
    tags.push(resultTag(winner === 'foe', L, 320, false), resultTag(winner === 'me', R, 1050, true));
    for (const t of tags) { t.alpha = 0; stage.addChild(t); }
  }
  const fx = new Fx(fxLayer, stage);
  const tick = (t) => {
    const dt = (t.deltaMS / 1000) * Math.min(3, tweenConfig.speed);
    a.run(dt); b.run(dt);
    vs.dial.rotation += dt * 0.5;
  };
  Ticker.shared.add(tick);
  m.once('destroyed', () => { Ticker.shared.remove(tick); fx.destroy(); });

  // 1) 양옆에서 날아와 부딪친다
  a.x = 1900; b.x = -1900;
  sfx.whoosh();
  await Promise.all([tweenTo(a, { x: 0 }, 300, ease.inCubic), tweenTo(b, { x: 0 }, 300, ease.inCubic)]);
  // 2) 충돌: 번쩍임, 흔들림, VS 도장. 초상은 서서히 다가온다
  seam.visible = vs.visible = true;
  sfx.hit(1); sfx.battleStart();
  fx.flash(0xffffff, 0.75, 260);
  fx.shake(46);
  fx.ring(540, MID, { color: C.goldLight, r0: 100, r1: 620, width: 26, ms: 480 });
  fx.burst(540, MID, { n: 34, tex: 'spark', colors: [C.goldLight, 0xffffff, shadeNum(foe.color, 0.3)], speed: 1300, g: 0, life: 0.7, scale: 1.1 });
  for (const s of [a.art, b.art]) { const k = s.scale.x; void tween(2600, (_t, e) => s.scale.set(k * (1 + 0.07 * e)), ease.outQuad); }
  await tween(240, (_t, e) => vs.scale.set(2.6 - 1.6 * e), ease.outCubic);
  // 3) 대사: 시작은 상대가 먼저, 결과는 이긴 쪽이 먼저. 진 쪽은 회색으로 물든다
  if (winner) {
    const loser = winner === 'me' ? a : b; // a = 상대(위), b = 나(아래)
    void tween(420, (_t, e) => { loser.gray(e); for (const t of tags) t.alpha = e; }, ease.outCubic);
  }
  const [first, second] = winner === 'me' ? [lb, la] : [la, lb];
  await first.type();
  await wait(240);
  await second.type();
  await wait(winner ? 1000 : 750); // 결과 대사는 조금 더 오래
  // 4) 양옆으로 갈라지며 보드가 드러난다
  sfx.whoosh();
  la.visible = lb.visible = seam.visible = false;
  for (const t of tags) t.visible = false;
  void tween(200, (_t, e) => { vs.scale.set(1 + 0.6 * e); vs.alpha = 1 - e; });
  await Promise.all([tweenTo(a, { x: 1900 }, 280, ease.inCubic), tweenTo(b, { x: -1900 }, 280, ease.inCubic)]);
  await m.close();
}
