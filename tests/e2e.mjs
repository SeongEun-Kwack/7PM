// Playwright 스모크: node tests/e2e.mjs   (BASE_URL, DAYS, PRINCESS(0-6), BASELINE=1, HEADED=1)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE_URL || 'http://localhost:8765';
const DAYS = Number(process.env.DAYS || 3);
const PRINCESS = Number(process.env.PRINCESS || 0);
// LAYOUT=landscape : 가로 레이아웃 (960x540 창, 결과는 tests/out-landscape, 기준선 tests/baseline-landscape)
const LAND = process.env.LAYOUT === 'landscape';
const OUT = path.join(ROOT, LAND ? 'tests/out-landscape' : 'tests/out'), BASELINE = path.join(ROOT, LAND ? 'tests/baseline-landscape' : 'tests/baseline');
const LOCAL_PIXI = path.join(ROOT, 'vendor/pixi/pixi.min.mjs');
const PIXI = fs.existsSync(LOCAL_PIXI) ? LOCAL_PIXI : '/tmp/claude-0/s/063493368355/scratchpad/pixi/package/dist/pixi.min.mjs';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(BASELINE, { recursive: true });

const browser = await chromium.launch({ headless: !process.env.HEADED });
const ctx = await browser.newContext({ viewport: LAND ? { width: 960, height: 540 } : { width: 540, height: 960 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { try { localStorage.setItem('spm.tutorialAuto', '1'); } catch {} });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
await page.route(/cdn\.jsdelivr\.net\/npm\/pixi\.js/, (r) => r.fulfill({ body: fs.readFileSync(PIXI), contentType: 'text/javascript' }));

const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot', name); };
const state = () => page.evaluate(() => {
  const s = window.__game?.scenes;
  const sc = s?.current;
  return { name: s?.currentName, phase: sc?.phase, day: sc?.run?.day, hand: sc?.handView?.cards?.length, hearts: sc?.run?.hearts };
});
const fail = async (msg) => { console.error('FAIL:', msg); await shot('fail').catch(() => {}); await browser.close(); process.exit(1); };

await page.goto(`${BASE}/?fast=1&seed=${process.env.SEED ?? 12345}${LAND ? '&layout=landscape' : '&layout=portrait'}`);
await page.waitForFunction(() => window.__game?.scenes?.currentName === 'title', null, { timeout: 120000 })
  .catch(() => fail('title scene not reached'));
await page.waitForTimeout(1500);
await shot('title');

// 공주 선택 후 시작 (start() 는 씬 전환까지 await 하므로 기다리지 않는다)
await page.evaluate((k) => { const t = window.__game.scenes.current; t.select(k, true); t.start(); }, PRINCESS);
await page.waitForFunction(() => window.__game.scenes.currentName === 'run', null, { timeout: 60000 }).catch(() => fail('run scene not reached'));

let shotPrep = false, shotBattle = false, lastSig = '', stuck = 0;
const t0 = Date.now();
let final;
for (;;) {
  if (Date.now() - t0 > 240000) await fail('timeout');
  if (errors.length) break;
  const st = await state();
  final = st;
  if (st.name === 'end') break;
  if (st.name === 'run' && st.phase === 'prep' && st.day > DAYS) break; // DAYS 일 완주
  if (st.name === 'run' && st.phase === 'prep' && st.day >= 1) {
    if (!shotPrep && st.day === 1) { await page.waitForTimeout(600); await shot('day1-prep'); shotPrep = true; }
    if (st.hand > 1) {
      // 한 장만 남기고 모두 버리기 (doDiscard 는 전투까지 이어지므로 await 하지 않음)
      await page.evaluate(() => {
        const sc = window.__game.scenes.current;
        if (sc.phase !== 'prep') return;
        const v = sc.handView.cards[0];
        if (v) sc.doDiscard(v);
      });
      await page.waitForTimeout(60);
      continue;
    }
  }
  if (st.name === 'run' && st.phase === 'battle' && !shotBattle) { await page.waitForTimeout(500); await shot('battle'); shotBattle = true; }
  // 오버레이(배너·이벤트·보상·상점 등) 해제: 중앙/하단 탭. 진행이 없으면 위치를 바꿔 가며 시도
  const sig = JSON.stringify(st);
  stuck = sig === lastSig ? stuck + 1 : 0;
  lastSig = sig;
  const spots = LAND
    ? [[480, 260], [480, 300], [645, 460], [380, 250], [315, 300], [580, 250]]
    : [[270, 480], [270, 900], [270, 700], [270, 300], [135, 600], [405, 600]];
  const [x, y] = spots[stuck % spots.length];
  if (st.phase !== 'prep' || stuck > 4) await page.mouse.click(x, y);
  await page.waitForTimeout(250);
}
await page.waitForTimeout(800);
await shot(final?.name === 'end' ? 'end' : 'after');

if (errors.length) { console.error('ERRORS:\n' + errors.join('\n')); await browser.close(); process.exit(1); }

// 결정적인 화면(title, day1-prep)만 baseline 으로 저장 (이미 있으면 BASELINE=1 일 때만 덮어씀)
for (const n of ['title', 'day1-prep']) {
  const dst = path.join(BASELINE, n + '.png');
  if (fs.existsSync(path.join(OUT, n + '.png')) && (!fs.existsSync(dst) || process.env.BASELINE)) fs.copyFileSync(path.join(OUT, n + '.png'), dst);
}
console.log('PASS', JSON.stringify(final));
await browser.close();
