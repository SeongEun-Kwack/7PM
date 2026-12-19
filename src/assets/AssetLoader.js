// 에셋 로더: manifest.json의 키마다 "실제 파일이 있으면 사용, 없으면 더미 생성"
import { Assets, Texture } from 'pixi.js';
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
 * 타원 카메오로 쓰이는 이미지의 표준 크기 (더미 아트와 같은 비율).
 * 어떤 비율·해상도의 파일이든(예: 1024 정사각) 로드 시 이 크기로 중앙 크롭 + 축소한다.
 * → 늘어나 찌그러지지 않고, 원본 해상도 그대로 GPU에 올라가지 않는다.
 */
const NORMALIZE = { card: [450, 520], portrait: [512, 576] };

/** 비율을 유지한 채 목표 크기를 꽉 채우도록(cover) 중앙 크롭 */
function fitCover(img, [w, h]) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (iw === w && ih === h) return img;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
  return c;
}

/** 동시 로드 수 제한 병렬 실행 */
async function pool(items, limit, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k], k); }
  });
  await Promise.all(workers);
}

/**
 * 매니페스트의 모든 키를 로드해 캐시에 채운다.
 * - manifest.present 에 있는 키: assets/img 의 파일을 병렬 로드 (실패 시 더미)
 * - 그 외 / ?dummy=1 : DummyArt 절차적 생성
 * onProgress(ratio) 는 BootScene 이 막대 갱신에 이미 사용 중 (0~1)
 * @param {{basePath:string, keys:Record<string,string>, present?:string[], probe?:boolean}} manifest
 * @param {any[]} cards cards.json (더미 생성에 필요)
 * @param {(ratio:number)=>void} [onProgress]
 * @returns {Promise<{real:number,dummy:number,forced:boolean,failed:string[]}>}
 */
export async function loadAll(manifest, cards, onProgress) {
  cardDefs = Object.fromEntries(cards.map((c) => [c.id, c]));
  const forceDummy = new URLSearchParams(globalThis.location?.search ?? '').get('dummy') === '1';
  const entries = Object.entries(manifest.keys);
  const present = new Set(manifest.present ?? []);
  const failed = [];
  let done = 0, real = 0, dummy = 0;
  const tick = () => onProgress?.(++done / entries.length);

  // 1) 파일 로드 (병렬)
  const fileKeys = [];
  for (const [key, rel] of entries) {
    if (forceDummy) continue;
    if (manifest.probe) fileKeys.push([key, rel, true]);
    else if (present.has(key)) fileKeys.push([key, rel]);
  }
  const resolved = new Set();
  await pool(fileKeys, 8, async ([key, rel, probe]) => {
    const url = manifest.basePath + rel;
    if (probe && !(await exists(url))) return;
    const img = await loadImage(url);
    if (img) {
      const size = NORMALIZE[key.split(':')[0]];
      cache.set(key, Texture.from(size ? fitCover(img, size) : img));
      resolved.add(key); real++; tick();
    } else failed.push(key);
  });

  // 2) 나머지는 더미 (UI 갱신 양보하며 생성)
  let n = 0;
  for (const [key] of entries) {
    if (resolved.has(key)) continue;
    cache.set(key, Texture.from(makeDummy(key)));
    dummy++; tick();
    if (++n % 8 === 0) await new Promise((r) => setTimeout(r));
  }
  if (failed.length) console.warn('[assets] 파일 로드 실패 → 더미 사용:', failed.join(', '));
  stats = { real, dummy, forced: forceDummy, failed };
  return stats;
}

/** 마지막 loadAll 결과 (디버그/테스트용) */
export function assetStats() { return stats; }

/** 파티클용 텍스처. fx.js 가 기본 절차 텍스처 대신 우선 사용하도록 연결할 수 있다. 없으면 undefined */
export function getFxTexture(name) { return cache.get(`fx:${name}`); }

/**
 * 타원으로 잘라낸 텍스처 (카메오). 마스크 대신 미리 구워 성능을 아낀다.
 * 실제 이미지든 더미든 같은 방식으로 처리된다.
 */
export function getOval(key) {
  const ck = `oval:${key}`;
  let t = cache.get(ck);
  if (t) return t;
  const src = getTexture(key).source.resource;
  const w = src.width, h = src.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(src, 0, 0, w, h);
  t = Texture.from(c);
  cache.set(ck, t);
  return t;
}

/** 캐시된 텍스처 반환 */
export function getTexture(key) {
  const t = cache.get(key);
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
