// 에셋 로더: manifest.json의 키마다 "실제 파일이 있으면 사용, 없으면 더미 생성"
import { Texture } from 'pixi.js';
import * as Dummy from './DummyArt.js';
import { PRINCESS_BY_ID } from '../data/princesses.js';

/** @type {Map<string, Texture>} */
const cache = new Map();
/** @type {Record<string, any>} */
let cardDefs = {};
let stats = { real: 0, dummy: 0, forced: false, failed: [] };

/** 파일 존재 확인 (정적 서버: 없으면 404). 응답이 이미지가 아니면(SPA fallback 등) 없는 것으로 취급 */
async function exists(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
    const type = r.headers.get('content-type') ?? '';
    return r.ok && type.startsWith('image/');
  } catch { return false; }
}

/** 키에 해당하는 더미 캔버스 생성 */
function makeDummy(key) {
  const [kind, id] = key.split(':');
  if (kind === 'card') {
    const def = cardDefs[id];
    return Dummy.cardArt(def, PRINCESS_BY_ID[def.princess]);
  }
  if (kind === 'portrait') return Dummy.portrait(PRINCESS_BY_ID[id]);
  if (kind === 'emblem') return Dummy.emblemIcon(id);
  if (kind === 'fx') return Dummy.fxTexture(id);
  if (key === 'frame:card') return Dummy.frame();
  if (key === 'frame:back') return Dummy.cardBack();
  if (key === 'ui:button') return Dummy.button();
  if (key === 'ui:panel') return Dummy.panel();
  if (key === 'ui:bg') return Dummy.background();
  throw new Error(`No dummy generator for key: ${key}`);
}

/** 이미지 파일 로드. 실패하면 null (콘솔 에러 없이 더미로 대체) */
function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * 카메오(타원)로만 쓰이는 이미지의 표준 크기 (더미 아트와 같은 비율 450:520 / 512:576).
 * 최대 표시 크기 기준(카드 160x185 비행 연출, 초상 EndScene 300x336)의 약 1.3~1.4배.
 * 카드는 PC(고해상도 화면)에서 깨져 보이지 않도록 기존 224x260 의 1.5배(336x390)로 굽는다.
 * 표시 크기는 각 Sprite 가 width/height 로 정하므로 레이아웃은 그대로다.
 * 로드 시 중앙 크롭 + 축소 + 타원 클립까지 한 번에 끝내므로 원본/사각형 텍스처는 GPU에 올라가지 않는다.
 */
const CARD_SCALE = 1.5;
const NORMALIZE = { card: [Math.round(224 * CARD_SCALE), Math.round(260 * CARD_SCALE)], portrait: [384, 432] };

/** PNG/WebP 헤더에서 가로·세로를 읽는다 (디코딩 없이). 모르는 형식이면 null */
function imageSize(b) {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) { // PNG IHDR
    const v = new DataView(b.buffer, b.byteOffset);
    return [v.getUint32(16), v.getUint32(20)];
  }
  if (b.length > 30 && b[0] === 0x52 && b[8] === 0x57) { // RIFF....WEBP
    const t = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (t === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
    if (t === 'VP8 ') return [(b[26] | b[27] << 8) & 0x3fff, (b[28] | b[29] << 8) & 0x3fff];
    if (t === 'VP8L') { const n = b[21] | b[22] << 8 | b[23] << 16 | b[24] << 24; return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  }
  return null;
}

/** 소스(ImageBitmap/Image)를 [w,h] cover 크롭해 타원으로 잘라 캔버스에 굽는다 */
function bakeOval(src, iw, ih, [w, h], crop = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  if (crop) {
    const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
    ctx.drawImage(src, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
  } else ctx.drawImage(src, 0, 0, w, h);
  return c;
}

/**
 * 카메오 이미지를 받아 표준 크기 타원 캔버스로 반환. 실패하면 null.
 * 1순위: fetch→blob→createImageBitmap(크롭+리사이즈) 로 원본 크기 비트맵 없이 바로 축소 디코딩
 * 2순위(실패 시): 기존 Image + canvas 경로
 */
async function loadOval(url, size) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const buf = new Uint8Array(await res.arrayBuffer());
    const blob = new Blob([buf], { type: res.headers.get('content-type') || 'image/png' });
    const dim = imageSize(buf);
    if (dim) {
      const [iw, ih] = dim, [w, h] = size;
      const s = Math.max(w / iw, h / ih), sw = Math.round(w / s), sh = Math.round(h / s);
      const bmp = await createImageBitmap(blob, Math.round((iw - sw) / 2), Math.round((ih - sh) / 2), sw, sh,
        { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
      try { return bakeOval(bmp, w, h, size, false); } finally { bmp.close(); }
    }
    const bmp = await createImageBitmap(blob); // 크기를 모르면 전체 디코딩 후 크롭
    try { return bakeOval(bmp, bmp.width, bmp.height, size); } finally { bmp.close(); }
  } catch { /* 폴백 */ }
  const img = await loadImage(url);
  return img ? bakeOval(img, img.naturalWidth || img.width, img.naturalHeight || img.height, size) : null;
}

/** 동시 로드 수 제한 병렬 실행 */
async function pool(items, limit, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k], k); }
  });
  await Promise.all(workers);
}

let restPromise = Promise.resolve();

/** 나머지 카드까지 전부 로드됐을 때 resolve 되는 프로미스 (타이틀의 '운명 시작' 전에 await) */
export function cardsReady() { return restPromise; }

/**
 * 매니페스트의 키를 로드해 캐시에 채운다. 2단계:
 *  1) 타이틀에 필요한 것(UI/프레임/fx/문양/초상 + 공주별 미리보기 카드 3장)만 await 후 반환
 *  2) 나머지 카드는 같은 풀로 백그라운드 로드 → cardsReady()
 * 카드/초상은 타원으로 구운 텍스처만 캐시(`oval:key`)에 둔다 (사각형 텍스처는 보관하지 않음).
 * onProgress(ratio) 는 1단계 기준 0~1
 * @param {{basePath:string, keys:Record<string,string>, present?:string[], probe?:boolean}} manifest
 * @param {any[]} cards cards.json (더미 생성에 필요)
 * @param {(ratio:number)=>void} [onProgress]
 * @returns {Promise<{real:number,dummy:number,forced:boolean,failed:string[]}>}
 */
export async function loadAll(manifest, cards, onProgress) {
  cardDefs = Object.fromEntries(cards.map((c) => [c.id, c]));
  const forceDummy = new URLSearchParams(globalThis.location?.search ?? '').get('dummy') === '1';
  const present = new Set(manifest.present ?? []);
  const failed = [];
  stats = { real: 0, dummy: 0, forced: forceDummy, failed };

  // 타이틀 미리보기 카드: TitleScene.renderInfo 가 공주마다 defs[0,2,3] 를 보여준다.
  // 공주를 자유롭게 넘겨보므로 7명 전부의 미리보기(21장)를 1단계에 포함한다.
  const byPrincess = {};
  for (const c of cards) (byPrincess[c.princess] ??= []).push(c.id);
  const preview = new Set(Object.values(byPrincess).flatMap((ids) => [0, 2, 3].map((i) => ids[i]).filter(Boolean).map((id) => `card:${id}`)));
  const all = Object.keys(manifest.keys);
  const first = all.filter((k) => !k.startsWith('card:') || preview.has(k));
  const rest = all.filter((k) => !first.includes(k));

  const loadKey = async (key) => {
    const url = manifest.basePath + manifest.keys[key];
    const kind = key.split(':')[0];
    const size = NORMALIZE[kind];
    const useFile = !forceDummy && (manifest.probe ? await exists(url) : present.has(key));
    let src = null;
    if (useFile) src = size ? await loadOval(url, size) : await loadImage(url);
    if (src) stats.real++;
    else {
      if (useFile) failed.push(key);
      src = makeDummy(key);
      if (size) src = bakeOval(src, src.width, src.height, size);
      stats.dummy++;
      await new Promise((r) => setTimeout(r)); // 더미 생성 중 UI 갱신 양보
    }
    cache.set(size ? `oval:${key}` : key, Texture.from(src));
  };

  // 한 키의 실패가 전체 로드를 막지 않도록: 실패 시 더미로 폴백, 그것도 실패하면 로그만 남기고 계속
  const safeLoad = async (key) => {
    try { await loadKey(key); return; } catch (e) { console.warn('[assets] 로드 예외 → 더미 폴백:', key, e?.message ?? e); }
    try {
      const kind = key.split(':')[0], size = NORMALIZE[kind];
      let src = makeDummy(key);
      if (size) src = bakeOval(src, src.width, src.height, size);
      failed.push(key);
      cache.set(size ? `oval:${key}` : key, Texture.from(src));
    } catch (e) { console.error('[assets] 더미 생성도 실패:', key, e?.message ?? e); }
  };

  let done = 0;
  await pool(first, 8, async (key) => { await safeLoad(key); onProgress?.(++done / first.length); });
  restPromise = pool(rest, 8, safeLoad).catch((e) => console.error('[assets]', e)).then(() => {
    if (failed.length) console.warn('[assets] 파일 로드 실패 → 더미 사용:', failed.join(', '));
  });
  return stats;
}

/** 마지막 loadAll 결과 (디버그/테스트용) */
export function assetStats() { return stats; }

/** 파티클용 텍스처. fx.js 가 기본 절차 텍스처 대신 우선 사용하도록 연결할 수 있다. 없으면 undefined */
export function getFxTexture(name) { return cache.get(`fx:${name}`); }

/**
 * 타원으로 잘라낸 텍스처 (카메오). 로드 시 이미 구워 캐시돼 있다.
 * 아직 백그라운드 로드 중인 카드면 투명 자리표시자를 돌려준다 (cardsReady() 후 사용 권장).
 */
export function getOval(key) {
  const t = cache.get(`oval:${key}`);
  if (t) return t;
  if (!placeholder) {
    const [w, h] = NORMALIZE.card;
    placeholder = Texture.from(Object.assign(document.createElement('canvas'), { width: w, height: h }));
  }
  return placeholder;
}
let placeholder = null;

/** 캐시된 텍스처 반환. card:/portrait: 키는 사각형을 보관하지 않으므로 타원 텍스처를 돌려준다 */
export function getTexture(key) {
  const t = cache.get(key) ?? cache.get(`oval:${key}`);
  if (!t) throw new Error(`Texture not loaded: ${key}`);
  return t;
}

/** 문양 아이콘 텍스처 (흰색, tint 로 색 지정). 공주 객체 또는 문양 이름 */
export function getEmblem(princess) {
  const name = princess.emblem ?? princess;
  const key = `emblem:${name}`;
  let t = cache.get(key);
  if (!t) {
    t = Texture.from(Dummy.emblemIcon(name));
    cache.set(key, t);
  }
  return t;
}
