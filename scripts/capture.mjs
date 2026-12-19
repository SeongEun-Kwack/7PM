// 화면 캡처 (Windows, Edge headless + CDP). 먼저 npm run dev 를 띄운다.
// 사용: node scripts/capture.mjs <저장 폴더> [주소] [tut|play]
//  tut : 타이틀, 1일차 튜토리얼
//  play: 1일차 준비 → 카드 놓기 → 전투 → 2일차 준비
// 콘솔 오류가 있으면 종료 코드 2. 같은 탭 새로고침은 headless Edge에서 app.init이 멈춰서 모드별로 따로 띄운다.
import { spawn } from 'node:child_process';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const outDir = process.argv[2];
const base = process.argv[3] ?? 'http://localhost:8080/?fast=1';
const mode = process.argv[4] ?? 'tut';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333;
await mkdir(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const userDir = join(process.env.TEMP, 'spm-edge-profile-' + Date.now());
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDir}`,
  '--window-size=540,960', '--no-first-run', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });

let targets = [];
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch {}
  await sleep(200);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => {
  const r = await Promise.race([
    send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }),
    sleep(8000).then(() => ({ result: { result: { value: 'timeout' } } })),
  ]);
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval error');
  return r.result?.result?.value;
};
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(outDir, name + '.png'), Buffer.from(r.result.data, 'base64'));
  console.log('saved', name);
};
const finish = async () => {
  console.log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 10)));
  ws.close(); edge.kill();
  // 임시 Edge 프로필(실행마다 수십 MB)을 지운다. Edge가 파일을 놓을 때까지 잠깐 기다리며 재시도
  await sleep(500);
  await rm(userDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => console.warn('프로필 삭제 실패:', userDir));
  process.exit(errors.length ? 2 : 0);
};
const waitTitle = async () => {
  for (let i = 0; i < 60; i++) {
    const v = await evalJs(`typeof __game !== 'undefined' && __game.scenes.currentName`).catch(() => null);
    if (v === 'title') return;
    await sleep(250);
  }
  throw new Error('title not ready');
};
const phase = () => evalJs(`__game.scenes.current.phase`);

await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: base });
await waitTitle(); await sleep(800);

if (mode === 'tut') {
  await sleep(1500); await shot('01_title');
  await evalJs(`void __game.scenes.go('run', { princessId: 'honor' }); 1`);
  await sleep(2500);
  await shot('02_tutorial');
  await finish();
}

await evalJs(`localStorage.setItem('spm.tutorialHide','1'); void __game.scenes.go('run', { princessId: 'honor' }); 1`);
await sleep(3000);
await shot('03_prep_day1');

// 손패 첫 카드를 놓는다. 빈 칸을 먼저, 없으면 교체 칸
const playOne = `(() => {
  const s = __game.scenes.current; const v = s.handView.cards[0];
  if (s.needsNoTarget(v.card)) { s.tryCast(v); return 'cast'; }
  const m = s.validMap(v.card); const all = Object.keys(m);
  const keys = all.filter((k) => m[k] !== 'replace').concat(all.filter((k) => m[k] === 'replace'));
  if (!keys.length) return 'none';
  const k = keys[0]; const row = k.replace(/\\d+$/, ''); const i = Number(k.match(/\\d+$/)[0]);
  s.doPlay(v, { row, i }); return k + ':' + m[k];
})()`;

for (let n = 0; n < 8; n++) {
  if (await phase() !== 'prep') break;
  console.log('play:', await evalJs(playOne).catch((e) => e.message));
  await sleep(2300);
  if (n === 0) await shot('04_prep_played');
}
for (let n = 0; n < 20; n++) { if (await phase() === 'battle') break; await sleep(200); }
await sleep(600);
await shot('05_battle_start');
await sleep(900);
await shot('06_battle_mid');
for (let n = 0; n < 60; n++) { if (await phase() === 'prep') break; await sleep(500); }
await sleep(1200);
await shot('07_day2_prep');
await finish();
