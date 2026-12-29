// 배포본(dist) 안의 이미지만 WebP 로 줄인다. 원본 assets/img 는 건드리지 않는다.
// 사용: node scripts/optimize-images.mjs <distDir> [--strict]
import { existsSync } from 'node:fs';
import { readFile, writeFile, readdir, unlink, rmdir, realpath } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { NORMALIZE, cropRect } from '../src/assets/cardCrop.js';

const SMALL = 256; // 긴 변이 이 이하면 무손실
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const strict = args.includes('--strict') || Boolean(process.env.CI);
const distArg = args.find((a) => !a.startsWith('--'));
if (!distArg) {
  console.error('사용: node scripts/optimize-images.mjs <distDir> [--strict]');
  process.exit(2);
}

const dist = await realpath(distArg);
// 원본을 지우지 않도록: 저장소 루트(package.json 이 있는 폴더)는 거부
if (existsSync(join(dist, 'package.json'))) {
  console.error(`저장소 루트는 변환할 수 없습니다: ${dist}`);
  process.exit(2);
}

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch (e) {
  console.warn(`[optimize-images] sharp 를 불러올 수 없어 원본 이미지를 그대로 둡니다 (${e.code ?? e.message})`);
  process.exit(strict ? 1 : 0);
}

const manifestPath = join(dist, 'assets', 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const base = join(dist, manifest.basePath, '.');
const present = new Set(manifest.present ?? []);

// 원본 경로 → { out, size, keys }. 여러 키가 한 파일을 쓰면 한 번만 변환
const jobs = new Map();
const outputs = new Map(); // 출력 경로 → 원본 경로 (이름 충돌 검사)
for (const [key, rel] of Object.entries(manifest.keys)) {
  if (!existsSync(join(base, rel))) {
    if (present.has(key)) {
      console.warn(`[optimize-images] present 에 있는데 파일이 없음: ${key} → ${rel}`);
      if (strict) process.exit(1);
    }
    continue;
  }
  const size = NORMALIZE[key.split(':')[0]] ?? null;
  const job = jobs.get(rel);
  if (job) {
    if (String(job.size) !== String(size)) throw new Error(`한 파일을 다른 크기로 쓰는 키가 있음: ${rel}`);
    job.keys.push(key);
    continue;
  }
  const out = posix.join(posix.dirname(rel), `${posix.basename(rel, posix.extname(rel))}.webp`);
  if (outputs.has(out)) throw new Error(`출력 이름 충돌: ${outputs.get(out)} / ${rel}`);
  outputs.set(out, rel);
  jobs.set(rel, { out, size, keys: [key] });
}

async function convert(rel, { out, size, keys }) {
  const input = await readFile(join(base, rel));
  const meta = await sharp(input).metadata();
  let { width, height } = meta;
  let img = sharp(input);
  // 원본이 목표보다 작으면 확대하지 않고 그대로 둔다
  if (size && width >= size[0] && height >= size[1]) {
    // 게임 로더와 같은 범위. 그림 밖으로 나간 곳은 가장자리 색으로 채운다
    const r = cropRect(keys[0], width, height), over = (v) => Math.max(0, Math.ceil(v));
    const pad = { left: over(-r.x), top: over(-r.y), right: over(r.x + r.w - width), bottom: over(r.y + r.h - height) };
    const wide = await img.extend({ ...pad, extendWith: 'copy' }).toBuffer();
    img = sharp(wide).extract({ left: Math.floor(r.x + pad.left), top: Math.floor(r.y + pad.top), width: Math.floor(r.w), height: Math.floor(r.h) });
    [width, height] = size;
    img = img.resize(width, height, { fit: 'fill' });
  }
  const options = Math.max(width, height) <= SMALL
    ? { lossless: true, effort: 6 }
    : { quality: 90, alphaQuality: 100, smartSubsample: true, effort: 5 };
  await writeFile(join(base, out), await img.webp(options).toBuffer());
  for (const key of keys) manifest.keys[key] = out;
}

const queue = [...jobs];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) await convert(...queue.shift());
}));
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

// 변환 결과가 아닌 PNG/JPG 와 manifest 에 없는 이미지는 삭제
const keep = new Set(Object.values(manifest.keys).map((rel) => join(base, rel)));
let removed = 0;
async function prune(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await prune(path);
    else if (/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(entry.name) && !keep.has(path)) {
      await unlink(path);
      removed++;
    }
  }
  if (dir !== base && (await readdir(dir)).length === 0) await rmdir(dir);
}
if (existsSync(base)) await prune(base);

console.log(`[optimize-images] WebP ${jobs.size}개 생성, 이미지 ${removed}개 삭제`);
