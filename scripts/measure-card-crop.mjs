// 카드 그림마다 피사체를 측정해 자를 범위를 정한다 → src/assets/cardCrop.js 를 다시 쓴다.
// 사용: node scripts/measure-card-crop.mjs   (assets/img/cards 의 그림을 바꾼 뒤 실행. sharp 필요)
//   유닛: 얼굴 중심을 창 가로 중앙에, 머리 크기를 비슷하게 · 건물, 주문: 물체 전체를 창 가운데에
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const N = 300; // 측정용 폭
/** 카드 창에서 보이는 높이 ÷ 폭 (CardView.js 의 WINDOW) */
const SEEN = { unit: 570 / 594, building: 551 / 594, spell: 559 / 588 };
// 자동 측정이 틀리는 그림: 얼굴 [왼쪽, 오른쪽, 턱] (그림 폭, 폭, 높이에 대한 비율)
const FACE = {
  beauty_01: [0.355, 0.69, 0.56],      // 손과 얼굴이 이어짐
  beauty_06: [0.31, 0.66, 0.568],      // 팔과 얼굴이 이어짐
  wickedness_01: [0.293, 0.703, 0.61], // 목까지 얼굴로 잡힘
  wickedness_02: [0.293, 0.703, 0.59],
  wickedness_05: [0.31, 0.7, 0.61],    // 해골
  wickedness_06: [0.293, 0.703, 0.58],
};

async function measure({ id, type }) {
  const { data, info: { width: W, height: H } } = await sharp(`assets/img/cards/${id}.png`).flatten().resize(N, null).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => data.subarray((y * W + x) * 3, (y * W + x) * 3 + 3);
  const corners = [px(4, 4), px(W - 5, 4), px(4, H >> 2), px(W - 5, H >> 2)];
  const bg = [0, 1, 2].map((i) => corners.reduce((s, p) => s + p[i], 0) / 4);
  // 피사체 상자: 배경색과 다른 픽셀
  const cols = Array(W).fill(0), rows = Array(H).fill(0), skin = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [r, g, b] = px(x, y);
    if (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) > 48) { cols[x]++; rows[y]++; }
    skin[y * W + x] = +(r > 235 && g > 165 && g < 215 && b > 125 && b < 185 && r - g > 35 && g - b > 18);
  }
  const on = (v) => v >= 3;
  const box = { x0: cols.findIndex(on), x1: cols.findLastIndex(on), y0: rows.findIndex(on), y1: rows.findLastIndex(on) };
  let w, cx, top; // 단위: 그림 폭 = 1
  const seen = SEEN[type];
  if (type === 'unit') {
    const [l, r, chin] = FACE[id] ?? biggestBlob(skin, W, H);
    const chinY = (chin * H) / W, headH = chinY - box.y0 / W;
    w = Math.max((r - l) / 0.36, headH / (seen * 0.62)); // 얼굴 폭 36%, 모자까지의 머리 높이는 62%까지
    cx = (l + r) / 2;
    top = chinY - 0.68 * seen * w; // 턱이 창의 68% 높이
  } else {
    const bw = (box.x1 - box.x0) / W, bh = (box.y1 - box.y0) / W, k = type === 'building' ? 0.78 : 0.74;
    w = Math.max(bw / 0.78, bh / (seen * k));
    cx = (box.x0 + box.x1) / 2 / W;
    top = (box.y0 + box.y1) / 2 / W - (type === 'building' ? 0.53 : 0.5) * seen * w;
  }
  return [cx - w / 2, top, w].map((v) => +v.toFixed(3));
}

/** 살색 픽셀의 가장 큰 덩어리 → [왼쪽, 오른쪽, 아래] 비율 */
function biggestBlob(on, W, H) {
  let best = [], left = new Uint8Array(on);
  for (let s = 0; s < left.length; s++) {
    if (!left[s]) continue;
    const q = [s]; left[s] = 0;
    for (let i = 0; i < q.length; i++) for (const d of [1, -1, W, -W]) if (left[q[i] + d]) { left[q[i] + d] = 0; q.push(q[i] + d); }
    if (q.length > best.length) best = q;
  }
  const xs = best.map((p) => p % W);
  return [Math.min(...xs) / W, Math.max(...xs) / W, Math.floor(Math.max(...best) / W) / H];
}

const cards = JSON.parse(await readFile('src/data/cards.json', 'utf8'));
const lines = [];
for (const c of cards) lines.push(`  ${c.id}: [${(await measure(c)).join(', ')}],`);
const file = 'src/assets/cardCrop.js', src = await readFile(file, 'utf8');
await writeFile(file, src.replace(/(CARD_CROP = \{\n)[\s\S]*?(\n\};)/, `$1${lines.join('\n')}$2`));
console.log(`${lines.length}장 측정 → ${file}`);
