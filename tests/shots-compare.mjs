// tests/out/*.png 를 tests/baseline/*.png 와 비교: node tests/shots-compare.mjs  (THRESHOLD=0.5 → %)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LAND = process.env.LAYOUT === 'landscape';
const OUT = path.join(ROOT, LAND ? 'tests/out-landscape' : 'tests/out'), BASE = path.join(ROOT, LAND ? 'tests/baseline-landscape' : 'tests/baseline');
const THRESHOLD = Number(process.env.THRESHOLD ?? 0.5);
const PIXEL_TOL = 16; // 채널당 허용 오차 (안티앨리어싱 노이즈)

const names = fs.readdirSync(BASE).filter((f) => f.endsWith('.png'));
if (!names.length) { console.error('baseline 이 비어 있음'); process.exit(1); }

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const b64 = (p) => fs.readFileSync(p).toString('base64');
let bad = 0;
for (const n of names) {
  const cur = path.join(OUT, n);
  if (!fs.existsSync(cur)) { console.log(`${n}: out 에 없음 (건너뜀)`); continue; }
  const pct = await page.evaluate(async ([a, b, tol]) => {
    const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(a), load(b)]);
    if (A.width !== B.width || A.height !== B.height) return 100;
    const c = document.getElementById('c');
    c.width = A.width; c.height = A.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, c.width, c.height).data;
    let diff = 0;
    for (let i = 0; i < da.length; i += 4) {
      if (Math.abs(da[i] - db[i]) > tol || Math.abs(da[i + 1] - db[i + 1]) > tol || Math.abs(da[i + 2] - db[i + 2]) > tol) diff++;
    }
    return (diff / (da.length / 4)) * 100;
  }, [b64(cur), b64(path.join(BASE, n)), PIXEL_TOL]);
  const ok = pct <= THRESHOLD;
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'DIFF'} ${n}: ${pct.toFixed(3)}% (threshold ${THRESHOLD}%)`);
}
await browser.close();
process.exit(bad ? 1 : 0);
