// 반응형 배치: 화면 크기 → 스테이지 크기와 모든 앵커. 렌더링을 모르는 순수 계산이라 node 에서도 시험한다.
//
// 좌표 규칙
//   가로: x = 540 이 언제나 화면 가운데. 왼쪽 끝 V.left(≤ 0), 오른쪽 끝 V.right(≥ 1080). 넓은 화면은 좌우로 늘어난다
//   세로: y = 0 이 위, V.H 가 아래. 긴 화면은 아래로 늘어난다
// 앵커
//   위: HUD, 로고 · 가운데: 보드(HUD 와 손패 사이), 선택 창 · 아래: 손패, 버리기, 덱, 전투 버튼 · 좌우: 초상, 버리기, 덱
// 화면에 붙는 값을 새로 쓸 때는 숫자를 박지 말고 V 나 LAYOUT 에서 가져온다.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const HUD_H = 198;        // HUD 높이 (놋쇠 띠까지)
const MIN_H = 1820;              // 이보다 짧아지면 전체를 줄이고 좌우를 넓힌다
const COMPACT_AT = 0.7;          // 가로/세로가 이 이상이면(3:4 등) 버리기와 덱을 손패 양옆으로 올린다
const COMPACT_MIN_H = 1670;

/** 화면(스테이지) 크기와 가장자리. overlay: 1080×1920 기준으로 짠 선택 창을 가운데에 맞추는 변환 */
export const V = { W: 1080, H: 1920, left: 0, right: 1080, scale: 1, compact: false, overlay: { x: 0, y: 0, scale: 1 } };

/** 게임 화면 배치 (스테이지 좌표) */
export const LAYOUT = {
  frontX: [], backX: [],
  y: { enemy: { B: 0, F: 0 }, player: { F: 0, B: 0 } },
  frontScale: 0.9, backScale: 0.725,
  lineY: 0,
  zone: { enemy: [0, 0], player: [0, 0] }, // 진영 판 세로 범위 (카드 경계를 감싼다)
  tray: { x: 0, w: 1080 },                 // 나무 쟁반 가로 범위
  hand: { x: 540, y: 0, scale: 1, w: 1000 },
  bottomY: 0,
  discard: { x: 0, y: 0, w: 240, h: 150 },
  deck: { x: 0, y: 0 },
  status: { x: 0, y: 0, scale: 1 },
  battle: { textY: 0, barY: 0, roundY: 0 },
};

/** 화면 크기(CSS px)로 V 와 LAYOUT 을 다시 계산한다. 가로 화면은 지원하지 않아 9:16 으로 가운데에 세운다 */
export function setView(w, h) {
  if (w > h) w = (h * 9) / 16;
  const compact = w / h >= COMPACT_AT;
  const s = Math.min(w / 1080, h / (compact ? COMPACT_MIN_H : MIN_H));
  const W = w / s, H = h / s;
  const os = Math.min(1, H / 1860);
  Object.assign(V, { W, H, left: 540 - W / 2, right: 540 + W / 2, scale: s, compact, overlay: { x: 540 - 540 * os, y: H / 2 - 960 * os, scale: os } });

  const L = LAYOUT, short = clamp((1920 - H) / 100, 0, 1), tall = clamp((H - 1920) / 500, 0, 1);
  // ---- 아래 앵커 ----
  L.bottomY = H - (compact ? 96 : 114 - 10 * short);
  if (compact) {
    const side = 240 + 24;                               // 양옆 칸 (버리기 / 덱과 상태판)
    Object.assign(L.hand, { y: H - 172, scale: 1, w: W - side * 2 - 40 });
    Object.assign(L.discard, { x: V.left + 24 + 120, y: H - 172 });
    Object.assign(L.deck, { x: V.right - 24 - 120, y: H - 118 });
    Object.assign(L.status, { x: L.deck.x, y: H - 244, scale: 0.52 });
  } else {
    const k = 1 + 0.14 * tall;
    Object.assign(L.hand, { y: L.bottomY - 118 - 140 * k - 30 * tall, scale: k, w: Math.min(W - 80, 1300) });
    Object.assign(L.discard, { x: V.left + 150, y: L.bottomY });  // 좌우 여백 30
    Object.assign(L.deck, { x: V.right - 90, y: L.bottomY });     // 덱 그림은 x-52 ~ x+60
    Object.assign(L.status, { x: 540, y: L.bottomY, scale: 1 });
  }
  // ---- 가운데: 보드는 HUD 와 손패 사이를 채운다 ----
  const top = HUD_H + 26 - 14 * short, bot = L.hand.y - 140 * L.hand.scale - (compact ? 40 : 56 - 12 * short);
  const room = bot - top;
  const FRONT = 274, BACK = 220, PAD = 6, MID = 46, RIM = 10; // 카드 실제 경계(빛 포함 304)×0.9, ×0.725
  const height = (f, g, m) => 2 * (PAD + BACK * f + g + FRONT * f + MID + m + RIM);
  const f = clamp((room - 2 * (PAD + 8 + MID + RIM)) / (2 * (FRONT + BACK)), 0.85, 1.11); // 1.11: 전열 카드가 옆 카드와 닿지 않는 최대
  const spare = Math.max(0, room - height(f, 8, 0));
  const g = 8 + Math.min(24, spare * 0.12), m = Math.min(40, spare * 0.12);
  const y0 = top + (room - height(f, g, m)) / 2 + RIM;
  L.frontScale = 0.9 * f; L.backScale = 0.725 * f;
  L.zone.enemy[0] = y0;
  L.y.enemy.B = y0 + PAD + (BACK * f) / 2;
  L.y.enemy.F = L.y.enemy.B + (BACK * f) / 2 + g + (FRONT * f) / 2;
  L.lineY = L.y.enemy.F + (FRONT * f) / 2 + MID + m;
  L.zone.enemy[1] = L.lineY - 40;
  L.zone.player[0] = L.lineY + 40;
  L.y.player.F = 2 * L.lineY - L.y.enemy.F;
  L.y.player.B = 2 * L.lineY - L.y.enemy.B;
  L.zone.player[1] = 2 * L.lineY - y0;
  const kx = Math.min(W / 1080, 1.2);                    // 넓은 화면은 칸 사이를 벌린다
  L.frontX = [-1.5, -0.5, 0.5, 1.5].map((n) => 540 + n * 230 * kx);
  L.backX = [-1, 0, 1].map((n) => 540 + n * 230 * kx);
  L.tray.w = 1080 * kx; L.tray.x = 540 - L.tray.w / 2;
  // ---- 전투 중 아래쪽: 저울은 보드에, 버튼은 바닥에 붙고 라운드 글자는 그 사이 ----
  L.battle.textY = L.zone.player[1] + (compact ? 44 : 58);
  L.battle.barY = L.battle.textY + 46;
  L.battle.roundY = (L.battle.barY + 18 + L.bottomY - (compact ? 55 : 95)) / 2;
}

/** 슬롯 중심 (스테이지 좌표) */
export function slotPos(side, row, i) {
  return {
    x: row === 'F' ? LAYOUT.frontX[i] : LAYOUT.backX[i],
    y: LAYOUT.y[side][row],
    scale: row === 'F' ? LAYOUT.frontScale : LAYOUT.backScale,
  };
}

/** 선택 창 레이어를 화면 가운데에 맞춘다 */
export function fitOverlay(layer) {
  layer.position.set(V.overlay.x, V.overlay.y);
  layer.scale.set(V.overlay.scale);
}
/** 스테이지 y → 선택 창 레이어 y (보드에 맞춰 띄우는 토스트용) */
export const overlayY = (y) => (y - V.overlay.y) / V.overlay.scale;

/** 화면보다 넉넉한 사각형: 어둠막, 번쩍임, 장면 전환 막 */
export const COVER = [-2000, -2000, 5080, 6400];

setView(1080, 1920);
