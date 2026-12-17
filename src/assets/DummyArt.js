// 절차적 더미 아트 (Canvas2D) — 실제 이미지가 없을 때만 사용된다.
// 스타일: 로코코 카메오(파스텔 배경 위 상아색 부조 실루엣) + 금박 장식.
export const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/** 색 밝기 조절 (f>0 밝게, f<0 어둡게) */
export function shade(color, f) {
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  const m = (c) => Math.max(0, Math.min(255, Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f))));
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

const GOLD = '#c9a24a', GOLD_L = '#f3dc9a', GOLD_D = '#7a5a1e', IVORY = '#fbf3e0';
const TITLE_FONT = '"Cormorant Garamond", "Gowun Batang", serif';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function goldGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, GOLD_L); g.addColorStop(0.45, GOLD); g.addColorStop(0.55, GOLD_D); g.addColorStop(1, GOLD_L);
  return g;
}

// ---- 장식 요소 ---------------------------------------------------------------

/** 로코코 C자 소용돌이 (모서리 장식) */
function scroll(ctx, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(s * 0.9, 0, s * 1.1, s * 0.5, s * 0.7, s * 0.7);
  ctx.bezierCurveTo(s * 0.4, s * 0.85, s * 0.25, s * 0.55, s * 0.45, s * 0.45);
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(0, s * 0.9, s * 0.5, s * 1.1, s * 0.7, s * 0.7);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(s * 0.45, s * 0.45, s * 0.07, 0, Math.PI * 2); ctx.fill();
  // 잎사귀
  ctx.beginPath();
  ctx.moveTo(s * 0.15, s * 0.15);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.15, s * 0.95, s * 0.1);
  ctx.quadraticCurveTo(s * 0.5, s * 0.05, s * 0.15, s * 0.15);
  ctx.fill();
  ctx.restore();
}

function corners(ctx, w, h, inset, s) {
  scroll(ctx, inset, inset, s, 0);
  scroll(ctx, w - inset, inset, s, Math.PI / 2);
  scroll(ctx, w - inset, h - inset, s, Math.PI);
  scroll(ctx, inset, h - inset, s, -Math.PI / 2);
}

/** 다마스크 무늬 (배경용 반복 패턴) */
function damask(ctx, w, h, step, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
  for (let y = 0; y < h + step; y += step) {
    for (let x = (y / step) % 2 ? step / 2 : 0; x < w + step; x += step) {
      ctx.save(); ctx.translate(x, y);
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -step * 0.08);
        ctx.bezierCurveTo(step * 0.18, -step * 0.3, step * 0.05, -step * 0.38, 0, -step * 0.28);
        ctx.bezierCurveTo(-step * 0.05, -step * 0.38, -step * 0.18, -step * 0.3, 0, -step * 0.08);
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, step * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---- 문양 --------------------------------------------------------------------

/**
 * 문양. (cx,cy) 중심, r 반경
 * @param {string} shape coin|shield|heart|halo|eye|skull|wing|clock|sword
 */
export function drawEmblem(ctx, shape, cx, cy, r, fill = '#fff', stroke = 'rgba(0,0,0,.45)') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill; ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const S = r;
  switch (shape) {
    case 'coin': {
      ctx.beginPath(); ctx.arc(0, 0, S, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, S * 0.74, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? S * 0.2 : S * 0.5;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -S); ctx.lineTo(S * 0.85, -S * 0.7); ctx.lineTo(S * 0.8, S * 0.15);
      ctx.quadraticCurveTo(S * 0.6, S * 0.72, 0, S);
      ctx.quadraticCurveTo(-S * 0.6, S * 0.72, -S * 0.8, S * 0.15);
      ctx.lineTo(-S * 0.85, -S * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -S * 0.7); ctx.lineTo(0, S * 0.75); ctx.moveTo(-S * 0.55, -S * 0.1); ctx.lineTo(S * 0.55, -S * 0.1); ctx.stroke();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, S * 0.9);
      ctx.bezierCurveTo(-S * 1.35, S * 0.05, -S * 0.9, -S * 0.95, 0, -S * 0.35);
      ctx.bezierCurveTo(S * 0.9, -S * 0.95, S * 1.35, S * 0.05, 0, S * 0.9);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'halo': {
      ctx.beginPath(); ctx.ellipse(0, -S * 0.62, S * 0.7, S * 0.22, 0, 0, Math.PI * 2);
      ctx.lineWidth *= 2.2; ctx.stroke(); ctx.lineWidth /= 2.2;
      const w = S * 0.26;
      ctx.beginPath(); ctx.rect(-w / 2, -S * 0.2, w, S * 1.2); ctx.rect(-S * 0.45, S * 0.12, S * 0.9, w);
      ctx.fill(); ctx.stroke();
      break;
    }
    case 'eye': {
      ctx.beginPath();
      ctx.moveTo(-S, 0); ctx.quadraticCurveTo(0, -S, S, 0); ctx.quadraticCurveTo(0, S, -S, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, S * 0.36, 0, Math.PI * 2); ctx.fillStyle = stroke; ctx.fill();
      ctx.beginPath(); ctx.arc(-S * 0.1, -S * 0.1, S * 0.1, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
      break;
    }
    case 'skull': {
      ctx.beginPath(); ctx.ellipse(0, -S * 0.15, S * 0.72, S * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-S * 0.38, S * 0.3, S * 0.76, S * 0.6, S * 0.12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = stroke;
      ctx.beginPath(); ctx.ellipse(-S * 0.27, -S * 0.12, S * 0.17, S * 0.2, 0, 0, Math.PI * 2); ctx.ellipse(S * 0.27, -S * 0.12, S * 0.17, S * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-S * 0.14, S * 0.5); ctx.lineTo(-S * 0.14, S * 0.85); ctx.moveTo(S * 0.14, S * 0.5); ctx.lineTo(S * 0.14, S * 0.85); ctx.stroke();
      break;
    }
    case 'wing': {
      for (const dir of [-1, 1]) {
        ctx.save(); ctx.scale(dir, 1);
        for (let i = 0; i < 5; i++) {
          const a = -0.35 + i * 0.32, len = S * (1.05 - i * 0.1);
          ctx.save(); ctx.rotate(a);
          ctx.beginPath(); ctx.moveTo(S * 0.1, 0);
          ctx.quadraticCurveTo(len * 0.55, -S * 0.32, len, -S * 0.04);
          ctx.quadraticCurveTo(len * 0.55, S * 0.2, S * 0.1, S * 0.06);
          ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        ctx.restore();
      }
      break;
    }
    case 'clock': {
      ctx.beginPath(); ctx.arc(0, 0, S, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.sin(a) * S * 0.78, -Math.cos(a) * S * 0.78); ctx.lineTo(Math.sin(a) * S * 0.9, -Math.cos(a) * S * 0.9); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -S * 0.62); ctx.moveTo(0, 0); ctx.lineTo(S * 0.4, S * 0.1); ctx.stroke();
      break;
    }
    case 'sword': {
      ctx.beginPath(); ctx.moveTo(0, -S); ctx.lineTo(S * 0.16, -S * 0.75); ctx.lineTo(S * 0.12, S * 0.35); ctx.lineTo(-S * 0.12, S * 0.35); ctx.lineTo(-S * 0.16, -S * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-S * 0.55, S * 0.35, S * 1.1, S * 0.16, S * 0.08); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.rect(-S * 0.08, S * 0.5, S * 0.16, S * 0.35); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, S * 0.92, S * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    default:
      ctx.beginPath(); ctx.arc(0, 0, S, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ---- 실루엣 -------------------------------------------------------------------

/** 카메오 옆얼굴 흉상 (오른쪽을 봄). hat: 'tiara'|'helm'|'plume'|'veil'|'hood'|'curls'|'none' */
function bust(ctx, cx, base, S, fill, hat = 'none', accent = GOLD) {
  const P = (x, y) => [cx + x * S, base + y * S];
  const M = (x, y) => ctx.moveTo(...P(x, y));
  const B = (a, b, c, d, e, f) => ctx.bezierCurveTo(...P(a, b), ...P(c, d), ...P(e, f));
  ctx.fillStyle = fill;
  // 뒤쪽 머리 장식 (얼굴 뒤에 깔림)
  if (hat === 'hood') {
    ctx.beginPath(); M(-0.36, -0.2); B(-0.4, -0.7, -0.2, -0.95, 0.06, -0.9); B(0.2, -0.86, 0.24, -0.72, 0.22, -0.6);
    B(0.12, -0.62, 0.0, -0.5, -0.02, -0.3); ctx.closePath(); ctx.fill();
  }
  if (hat === 'veil') {
    ctx.save(); ctx.globalAlpha = 0.6;
    ctx.beginPath(); M(0.0, -0.86); B(-0.3, -0.84, -0.42, -0.5, -0.44, -0.12); B(-0.3, -0.2, -0.16, -0.3, -0.1, -0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 얼굴 옆선 + 목 + 어깨
  ctx.beginPath();
  M(-0.46, 0);
  B(-0.44, -0.2, -0.2, -0.28, -0.12, -0.36);
  B(-0.08, -0.4, -0.12, -0.46, -0.16, -0.52);
  B(-0.24, -0.62, -0.18, -0.84, 0.0, -0.84);
  B(0.1, -0.84, 0.15, -0.76, 0.15, -0.68);
  ctx.lineTo(...P(0.16, -0.655));
  B(0.17, -0.63, 0.205, -0.6, 0.205, -0.585);
  B(0.2, -0.57, 0.175, -0.565, 0.17, -0.56);
  B(0.18, -0.55, 0.175, -0.535, 0.165, -0.53);
  B(0.175, -0.52, 0.17, -0.505, 0.16, -0.5);
  B(0.165, -0.48, 0.15, -0.455, 0.12, -0.45);
  B(0.08, -0.445, 0.06, -0.43, 0.06, -0.4);
  B(0.06, -0.34, 0.1, -0.28, 0.22, -0.22);
  B(0.36, -0.16, 0.44, -0.1, 0.46, 0);
  ctx.closePath(); ctx.fill();
  // 머리카락 / 장식
  const curls = hat === 'curls' || hat === 'tiara' || hat === 'veil';
  if (curls) {
    ctx.beginPath(); ctx.ellipse(...P(-0.1, -0.76), S * 0.11, S * 0.085, -0.3, 0, Math.PI * 2); ctx.fill();
    for (const [x, y, r] of [[-0.15, -0.54, 0.035], [-0.165, -0.49, 0.032], [-0.155, -0.44, 0.03], [-0.13, -0.4, 0.026]]) {
      ctx.beginPath(); ctx.arc(...P(x, y), S * r, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (hat === 'none') { ctx.beginPath(); M(-0.17, -0.55); B(-0.24, -0.7, -0.14, -0.88, 0.04, -0.86); B(0.12, -0.85, 0.16, -0.8, 0.15, -0.72); B(0.06, -0.78, -0.06, -0.7, -0.17, -0.55); ctx.fill(); }
  if (hat === 'tiara') {
    ctx.fillStyle = accent;
    ctx.beginPath(); M(-0.12, -0.8);
    for (let k = 0; k < 5; k++) { const x = -0.12 + k * 0.05; ctx.lineTo(...P(x + 0.025, -0.8 - (k % 2 ? 0.05 : 0.1))); ctx.lineTo(...P(x + 0.05, -0.81)); }
    ctx.lineTo(...P(0.12, -0.78)); ctx.lineTo(...P(-0.12, -0.76)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = fill;
  } else if (hat === 'helm') {
    ctx.beginPath(); M(-0.2, -0.6); B(-0.24, -0.86, 0.1, -0.94, 0.17, -0.7); ctx.lineTo(...P(0.1, -0.66)); B(0.0, -0.72, -0.1, -0.66, -0.2, -0.6); ctx.fill();
    ctx.beginPath(); M(-0.02, -0.88); B(-0.2, -1.05, -0.36, -0.96, -0.42, -0.7); B(-0.32, -0.86, -0.16, -0.9, -0.02, -0.84); ctx.fill();
  } else if (hat === 'plume') {
    ctx.beginPath(); ctx.ellipse(...P(-0.02, -0.8), S * 0.26, S * 0.05, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); M(-0.12, -0.84); B(-0.05, -0.98, 0.1, -0.98, 0.08, -0.84); ctx.fill();
    ctx.beginPath(); M(-0.06, -0.88); B(-0.25, -1.08, -0.45, -0.95, -0.5, -0.74); B(-0.38, -0.88, -0.22, -0.92, -0.06, -0.84); ctx.fill();
  }
  // 은은한 음영 (부조 느낌)
  ctx.save();
  ctx.globalAlpha = 0.25; ctx.strokeStyle = '#000'; ctx.lineWidth = Math.max(1.5, S * 0.006);
  ctx.beginPath(); M(0.09, -0.62); B(0.11, -0.625, 0.125, -0.62, 0.13, -0.615); ctx.stroke(); // 눈썹/눈
  ctx.beginPath(); M(-0.3, -0.12); B(-0.1, -0.2, 0.1, -0.2, 0.3, -0.1); ctx.stroke();        // 드레스 깃
  ctx.restore();
}

/** 건물 실루엣: 시계탑 */
function tower(ctx, cx, base, size, fill, face) {
  ctx.fillStyle = fill;
  const w = size * 0.36;
  ctx.fillRect(cx - w / 2, base - size * 0.62, w, size * 0.62);
  ctx.fillRect(cx - w * 0.75, base - size * 0.12, w * 1.5, size * 0.12);
  ctx.beginPath(); ctx.moveTo(cx - w * 0.62, base - size * 0.62); ctx.lineTo(cx, base - size * 0.98); ctx.lineTo(cx + w * 0.62, base - size * 0.62); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, base - size * 1.0, size * 0.03, 0, Math.PI * 2); ctx.fill();
  // 시계 문자판
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, base - size * 0.47, w * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = fill; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, base - size * 0.47); ctx.lineTo(cx, base - size * 0.47 - w * 0.24);
  ctx.moveTo(cx, base - size * 0.47); ctx.lineTo(cx + w * 0.16, base - size * 0.47 + w * 0.06); ctx.stroke();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(cx, base - size * 0.22, w * 0.18, Math.PI, 0); ctx.lineTo(cx + w * 0.18, base - size * 0.12); ctx.lineTo(cx - w * 0.18, base - size * 0.12); ctx.fill();
}

/** 포탑: 지붕 위 대포 + 성가퀴, 치유탑: 분수 물줄기 (기본 시계탑 실루엣 위에 덧그림) */
function towerExtras(ctx, def, fill, dark) {
  if (def.kw?.turret) {
    ctx.save();
    ctx.fillStyle = fill;
    for (let k = -2; k <= 2; k += 2) ctx.fillRect(180 + k * 23 - 11, 118, 22, 20); // 성가퀴
    ctx.translate(232, 108); ctx.rotate(-0.35);
    ctx.fillStyle = dark; ctx.fillRect(0, -13, 96, 26);                            // 포신
    ctx.fillStyle = fill; ctx.fillRect(86, -17, 16, 34);
    ctx.restore();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(244, 118, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,170,0.95)'; sparkle(ctx, 330, 72, 20);          // 포구 불꽃
  } else if (def.kw?.healAura) {
    ctx.save();
    ctx.fillStyle = 'rgba(190,240,255,0.85)'; ctx.strokeStyle = 'rgba(190,240,255,0.85)'; ctx.lineWidth = 6;
    for (const dx of [-46, 0, 46]) { ctx.beginPath(); ctx.moveTo(180, 140); ctx.quadraticCurveTo(180 + dx * 0.6, 60, 180 + dx * 1.5, 150); ctx.stroke(); }
    for (const [x, y, r] of [[120, 120, 7], [240, 100, 9], [150, 70, 6], [215, 60, 6]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = fill; ctx.fillRect(110, 132, 140, 14); // 수반
    ctx.restore();
  }
}

function sparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}

/** 카메오 배경: 파스텔 방사 그라데이션 + 비네트 + 은은한 다마스크 */
function cameoBg(ctx, w, h, color) {
  const g = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, hex(shade(color, 0.45)));
  g.addColorStop(0.55, hex(color));
  g.addColorStop(1, hex(shade(color, -0.55)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  damask(ctx, w, h, 90, 'rgba(255,255,255,0.10)');
}

function hatFor(def) {
  const k = def.kw ?? {};
  if (k.guard) return 'helm';
  if (k.ranged) return 'plume';
  if (k.heal || k.faith) return 'veil';
  if (k.steal || k.curse || k.sacrifice) return 'hood';
  if (k.seduce) return 'curls';
  return def.id.endsWith('1') || def.id.endsWith('6') ? 'none' : 'curls';
}

// ---- 외부 API ------------------------------------------------------------------

/** 카드 일러스트 (360x416, 타원 카메오로 마스크되어 표시됨. 타원 비율 128:148 에 맞춤) */
export function cardArt(def, princess) {
  const [c, ctx] = makeCanvas(360, 416);
  ctx.scale(1, 416 / 400); // 구도는 360x400 기준으로 그린 뒤 세로로 살짝 늘림
  const col = princess.color;
  cameoBg(ctx, 360, 400, col);
  ctx.globalAlpha = 0.16;
  drawEmblem(ctx, princess.emblem, 180, 170, 140, '#fff', 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  const relief = hex(shade(col, 0.82));
  ctx.shadowColor = 'rgba(40,20,10,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  if (def.type === 'unit') bust(ctx, 175, 410, 400, relief, hatFor(def), hex(shade(col, -0.2)));
  else if (def.type === 'building') { tower(ctx, 180, 380, 330, relief, hex(shade(col, -0.25))); towerExtras(ctx, def, relief, hex(shade(col, -0.25))); }
  else {
    drawEmblem(ctx, def.spell?.type === 'rewind' ? 'clock' : princess.emblem, 180, 200, 92, relief, hex(shade(col, -0.45)));
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,250,230,0.9)';
    for (const [x, y, r] of [[80, 90, 16], [285, 120, 12], [260, 310, 18], [95, 300, 10], [180, 70, 9]]) sparkle(ctx, x, y, r);
  }
  ctx.shadowColor = 'transparent';
  return c;
}

/** 공주 초상 (512x576, 타원 카메오 1:1.12 비율): 카메오 흉상 + 티아라 */
export function portrait(princess) {
  const [c, ctx] = makeCanvas(512, 576);
  ctx.scale(1, 576 / 512); // 구도는 512x512 기준
  const col = princess.color;
  cameoBg(ctx, 512, 512, shade(col, -0.15));
  ctx.globalAlpha = 0.14;
  drawEmblem(ctx, princess.emblem, 256, 220, 200, '#fff', 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  ctx.shadowColor = 'rgba(30,10,10,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  bust(ctx, 250, 530, 560, hex(shade(col, 0.85)), 'tiara', GOLD);
  ctx.shadowColor = 'transparent';
  // 목걸이 보석
  ctx.fillStyle = hex(shade(col, -0.35));
  ctx.beginPath(); ctx.arc(250 + 0.12 * 560, 530 - 0.24 * 560, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.stroke();
  return c;
}

/** 카드 앞면 바탕 (400x544): 상아 양피지 + 금박 이중 테두리 + 로코코 모서리 */
export function frame() {
  const [c, ctx] = makeCanvas(400, 544);
  const W = 400, H = 544;
  ctx.fillStyle = goldGrad(ctx, 0, 0, W, H);
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 30); ctx.fill();
  const p = ctx.createLinearGradient(0, 0, 0, H);
  p.addColorStop(0, '#fffaf0'); p.addColorStop(1, '#efe0bd');
  ctx.fillStyle = p;
  ctx.beginPath(); ctx.roundRect(10, 10, W - 20, H - 20, 22); ctx.fill();
  damask(ctx, W, H, 70, 'rgba(201,162,74,0.10)');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(22, 22, W - 44, H - 44, 14); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(28, 28, W - 56, H - 56, 10); ctx.stroke();
  ctx.strokeStyle = GOLD_D; ctx.fillStyle = GOLD; ctx.lineWidth = 4;
  corners(ctx, W, H, 20, 62);
  return c;
}

/** 카드 뒷면 (400x544): 밤하늘 타로 + 금빛 시계 문자판 */
export function cardBack() {
  const [c, ctx] = makeCanvas(400, 544);
  const W = 400, H = 544;
  ctx.fillStyle = goldGrad(ctx, 0, 0, W, H);
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 30); ctx.fill();
  const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, H * 0.6);
  g.addColorStop(0, '#3b2a5e'); g.addColorStop(1, '#120a22');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(10, 10, W - 20, H - 20, 22); ctx.fill();
  damask(ctx, W, H, 64, 'rgba(243,220,154,0.08)');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(24, 24, W - 48, H - 48, 14); ctx.stroke();
  ctx.strokeStyle = GOLD_L; ctx.fillStyle = GOLD; ctx.lineWidth = 4;
  corners(ctx, W, H, 22, 58);
  // 문자판
  const cx = W / 2, cy = H / 2, R = 128;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R - 14, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = GOLD_L; ctx.font = `700 30px ${TITLE_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const roman = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  roman.forEach((r, i) => {
    const a = (i / 12) * Math.PI * 2;
    ctx.save(); ctx.translate(cx + Math.sin(a) * (R - 40), cy - Math.cos(a) * (R - 40)); ctx.rotate(a);
    ctx.fillText(r, 0, 0); ctx.restore();
  });
  // 바늘 + 별
  ctx.strokeStyle = GOLD_L; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - R * 0.62); ctx.stroke();
  ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * 0.32, cy + R * 0.18); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  for (const [x, y, r] of [[80, 80, 10], [320, 92, 7], [70, 460, 7], [330, 450, 11], [200, 64, 6], [200, 480, 8]]) sparkle(ctx, x, y, r);
  return c;
}

/** 버튼 바탕 (480x120): 금박 알약형 */
export function button() {
  const [c, ctx] = makeCanvas(480, 120);
  ctx.fillStyle = goldGrad(ctx, 0, 0, 0, 120);
  ctx.beginPath(); ctx.roundRect(2, 2, 476, 116, 58); ctx.fill();
  const g = ctx.createLinearGradient(0, 8, 0, 112);
  g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#ead39a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(9, 9, 462, 102, 51); ctx.fill();
  ctx.strokeStyle = 'rgba(122,90,30,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(16, 16, 448, 88, 44); ctx.stroke();
  return c;
}

/** 패널 바탕 (256x256, 9-slice 테두리 64px): 상아 + 금 테두리 + 모서리 소용돌이 */
export function panel() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = goldGrad(ctx, 0, 0, 256, 256);
  ctx.beginPath(); ctx.roundRect(0, 0, 256, 256, 28); ctx.fill();
  ctx.fillStyle = '#fbf3e0';
  ctx.beginPath(); ctx.roundRect(8, 8, 240, 240, 22); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(18, 18, 220, 220, 14); ctx.stroke();
  ctx.strokeStyle = GOLD_D; ctx.fillStyle = GOLD; ctx.lineWidth = 3;
  corners(ctx, 256, 256, 16, 44);
  return c;
}

/** 배경 (1080x1920): 한밤의 자주·와인 그라데이션 + 다마스크 + 비네트 */
export function background() {
  const [c, ctx] = makeCanvas(1080, 1920);
  const g = ctx.createLinearGradient(0, 0, 0, 1920);
  g.addColorStop(0, '#1a0d24'); g.addColorStop(0.4, '#2c1028'); g.addColorStop(0.6, '#2a0f24'); g.addColorStop(1, '#120819');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
  damask(ctx, 1080, 1920, 120, 'rgba(201,162,74,0.05)');
  const v = ctx.createRadialGradient(540, 960, 300, 540, 960, 1150);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, 1080, 1920);
  return c;
}

/** 작은 아이콘용 문양 (128x128, 흰색 → tint) */
export function emblemIcon(shape) {
  const [c, ctx] = makeCanvas(128, 128);
  drawEmblem(ctx, shape, 64, 64, 46, '#ffffff', 'rgba(0,0,0,0.35)');
  return c;
}

/** 교체 가능한 문양 아이콘 이름 (emblem:<name>) */
export const EMBLEM_NAMES = ['coin', 'shield', 'heart', 'halo', 'eye', 'skull', 'wing', 'clock', 'sword'];

/**
 * 파티클/연출용 흰색 텍스처 (fx.js 의 기본 절차 텍스처와 동일한 모양). name: dot|spark|shard|star|ray
 * 파일 교체용 내보내기에 사용. 흰색 + 알파로 만들어야 tint 가 먹는다.
 */
export const FX_SPECS = { dot: 32, spark: 48, shard: 32, star: 48, ray: 64 };
export function fxTexture(name) {
  const size = FX_SPECS[name];
  const [c, x] = makeCanvas(size, size);
  const s = size;
  if (name === 'dot') {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (name === 'spark') {
    const m = s / 2;
    x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(m, 0); x.quadraticCurveTo(m, m, s, m); x.quadraticCurveTo(m, m, m, s);
    x.quadraticCurveTo(m, m, 0, m); x.quadraticCurveTo(m, m, m, 0); x.fill();
  } else if (name === 'shard') {
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 2); x.lineTo(30, 10); x.lineTo(12, 30); x.closePath(); x.fill();
  } else if (name === 'star') {
    x.fillStyle = '#fff'; x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.2 : s * 0.48;
      x.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    }
    x.closePath(); x.fill();
  } else if (name === 'ray') {
    const g = x.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, s / 2 - 6); x.lineTo(s, s / 2 - 1); x.lineTo(s, s / 2 + 1); x.lineTo(0, s / 2 + 6); x.fill();
  } else throw new Error('unknown fx texture ' + name);
  return c;
}

export { IVORY };
