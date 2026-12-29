// 브라우저 퍼징: 실제 크롬에서 무작위로 끌고, 누르고, 연타하며 콘솔 오류, 처리되지 않은 예외, 멈춤을 찾는다.
// 사용: node tests/browser/monkey.mjs [--sec 60] [--seed 1] [--root dist] [--shots 폴더]
//   크롬 위치는 CHROME_PATH 로 바꿀 수 있다. 연출 타이밍 때문에 같은 시드라도 완전히 같은 순서로 재현되지는 않는다.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { mulberry32, pick } from '../../src/core/rng.js';

const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const SEC = Number(arg('sec', 60)), SEED = Number(arg('seed', 1)), ROOT = arg('root', '.'), SHOTS = arg('shots', '');
const STUCK_MS = 25000;   // 조작을 계속하는데 이 시간 동안 아무것도 안 바뀌면 멈춘 것으로 본다
const rng = mulberry32(SEED);
// 시드마다 다른 화면 비율: 20:9, 16:9, 16:10, 3:4, 폴드 안쪽 (--size 390x844 로 지정 가능)
const SIZES = ['360x800', '405x720', '400x640', '480x640', '442x552', '393x852'];
const [W, H] = arg('size', SIZES[SEED % SIZES.length]).split('x').map(Number);

const server = spawn(process.execPath, ['scripts/serve.mjs', '0', ROOT], { stdio: ['ignore', 'pipe', 'inherit'] });
const [line] = await once(server.stdout, 'data');
const base = String(line).trim();

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [], trail = [];
const report = (kind, text) => { errors.push(`[${kind}] ${text}\n    직전 조작: ${trail.slice(-6).join(' → ')}`); };
page.on('pageerror', (e) => report('예외', e.stack ?? e.message));
page.on('console', (m) => { if (m.type() === 'error') report('콘솔', m.text()); });
page.on('response', (r) => { if (r.status() >= 400) report('요청', `${r.status()} ${r.url()}`); });
// 배포본은 Pixi 를 CDN 에서 받는다. 시험은 네트워크에 기대지 않도록 같은 버전의 로컬 사본을 준다
await page.route('https://cdn.jsdelivr.net/npm/pixi.js@*/**', (r) => r.fulfill({ path: 'vendor/pixi/pixi.min.mjs', contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await page.addInitScript((hide) => { if (hide) localStorage.setItem('spm.tutorialHide', '1'); }, SEED % 2 === 0);

// 스테이지 좌표 → 화면 좌표. 화면 크기와 광고 칸에 따라 바뀌므로 조작 직전에 게임에서 읽는다 (view: state 가 갱신)
let view = null;
const at = (x, y) => [view.x + x * view.k, view.y + y * view.k];
const ov = (x, y) => [view.ox + x * view.os, view.oy + y * view.os]; // 선택 창 좌표(1080×1920) → 스테이지
const tap = async (x, y, n = 1) => { for (let i = 0; i < n; i++) await page.mouse.click(...at(x, y)); };
const state = async () => { const s = await readState(); view = s.view; return s; };
const readState = () => page.evaluate(() => {
  const s = __game.scenes, c = s.current, r = c?.run;
  const b = document.getElementById('app').getBoundingClientRect(), o = __game.toScreen(0, 0), { V, LAYOUT: L } = __game;
  const view = { x: b.x + o.x, y: b.y + o.y, k: V.scale, W: V.W, H: V.H, left: V.left, ox: V.overlay.x, oy: V.overlay.y, os: V.overlay.scale,
    rows: [L.y.enemy.B, L.y.enemy.F, L.y.player.F, L.y.player.B], xs: [...L.frontX], discard: [L.discard.x, L.discard.y], bottomY: L.bottomY, swapY: L.zone.player[1] + 64 };
  return { view, scene: s.currentName, phase: c?.phase ?? '', day: r?.day ?? 0, hand: r?.hand.length ?? 0, gold: r?.gold ?? 0, hearts: r?.hearts ?? 0,
    round: c?.roundText?.text ?? '', modals: c?.overlay?.children.length ?? 0, enabled: c?.handView?.enabled ?? false, help: !!c?.helpOpen,
    cards: (c?.handView?.cards ?? []).map((v) => { const p = c.toStage(v.getGlobalPosition()); return [p.x, p.y]; }) };
});
const slot = () => [pick(rng, view.xs) + (rng() - 0.5) * 80, pick(rng, view.rows) + (rng() - 0.5) * 80];
const anywhere = () => [view.left + rng() * view.W, rng() * view.H];

/** 상점, 보스 전날, 엔들리스처럼 처음부터는 닿기 어려운 날에서 시작한다 */
const startMidRun = () => page.evaluate(async ([day, princess, seed]) => {
  // 시작 버튼과 같은 중복 방지 플래그를 쓴다. 전환 중에 go() 를 또 부르면 실제로는 없는 오류가 난다
  const title = __game.scenes.current;
  if (__game.scenes.currentName !== 'title' || title.starting) return;
  title.starting = true;
  const { Run, FINAL_DAY } = await import(new URL('src/logic/run.js', location.href).href);
  const cards = title.mgr.data.cards;
  const run = new Run({ princessId: princess, cards, seed });
  run.day = day; run.gold = 60; run.hand.push(run.newCard(run.pool[0]));
  if (day >= FINAL_DAY) run.continueEndless();
  const units = cards.filter((c) => c.type === 'unit').map((c) => c.id);
  for (let i = 0; i < 4; i++) run.board.F[i] = { uid: run.uid(), defId: units[(seed + i * 5) % units.length], level: day + 2, buffAtk: 0, buffHp: 0, kw: {} };
  void __game.scenes.go('run', { run });
}, [pick(rng, [1, 2, 4, 8, 12, 13, 13, 17]), pick(rng, ['wealth', 'honor', 'beauty', 'holiness', 'wisdom', 'wickedness', 'freedom']), Math.floor(rng() * 1e6)]);

/** 보드 누르기: 운명 뒤바꾸기로 내 카드와 적 카드를 차례로 눌러 끝까지 된다 (v0.8.0에서 장면 전체가 입력을 가로챈 적이 있다) */
const checkBoardTap = async () => {
  await page.evaluate(async () => {
    const { Run } = await import(new URL('src/logic/run.js', location.href).href);
    const cards = __game.scenes.current.mgr.data.cards, run = new Run({ princessId: 'honor', cards, seed: 7 });
    const unit = cards.find((c) => c.type === 'unit').id;
    run.hand.push(run.newCard(cards.find((c) => c.spell?.type === 'swap').id));
    run.board.F[0] = { uid: run.uid(), defId: unit, level: 4, buffAtk: 0, buffHp: 0, kw: {} };
    localStorage.setItem('spm.tutorialHide', '1');
    void __game.scenes.go('run', { run });
  });
  await page.waitForFunction(() => __game.scenes.current.phase === 'prep', null, { timeout: 60000 });
  await page.evaluate(() => { const c = __game.scenes.current; c.startSwap(c.handView.cards.find((v) => c.run.def(v.card).spell?.type === 'swap')); });
  const press = async (side) => {
    const p = await page.evaluate((sd) => {
      const c = __game.scenes.current, at = sd === 'player' ? { row: 'F', i: 0 } : c.swapState.pairs.find((q) => q.own.row === 'F' && q.own.i === 0).foe;
      const g = c.board.viewAt(sd, at.row, at.i).getGlobalPosition(), b = __game.app.canvas.getBoundingClientRect();
      return [b.x + g.x, b.y + g.y];
    }, side);
    await page.mouse.click(...p); await page.waitForTimeout(300);
  };
  await press('player');
  if (await page.evaluate(() => !__game.scenes.current.swapState?.own)) return report('보드 누르기', '내 카드를 눌러도 선택되지 않음');
  await press('enemy');
  await page.waitForFunction(() => __game.scenes.current.phase !== 'swap', null, { timeout: 20000 }).catch(() => report('보드 누르기', '적 카드를 눌러도 맞바꾸지 않음'));
};

/** 한 번의 무작위 조작 */
async function act(s) {
  const roll = s.modals ? 0.72 + rng() * 0.28 : rng(); // 창이 열려 있으면 손패 조작은 건너뛴다
  if (s.help && rng() < 0.4) { trail.push('도움말 닫기'); await tap(...ov(540, 1640)); return; }
  if (s.scene === 'title' && rng() < 0.6) { trail.push('중간부터 시작'); await startMidRun(); return; }
  if (s.scene === 'title') { trail.push('타이틀'); await tap(...(rng() < 0.4 ? [540, view.H - 220] : anywhere())); return; }
  if (s.scene === 'end') { trail.push('결과 버튼'); await tap(pick(rng, [310, 540, 780]), view.H * (0.68 + rng() * 0.3)); return; }
  if (s.phase === 'prep' && s.enabled && s.cards.length && !s.modals && roll < 0.6) {
    const [x, y] = pick(rng, s.cards), to = rng() < 0.2 ? view.discard : slot();
    trail.push(`끌기 ${to.map(Math.round)}`);
    await page.mouse.move(...at(x, y)); await page.mouse.down();
    await page.mouse.move(...at((x + to[0]) / 2, (y + to[1]) / 2), { steps: 2 }); await page.mouse.move(...at(...to), { steps: 2 });
    await page.mouse.up(); return;
  }
  if (roll < 0.68 && s.cards.length) { const p = pick(rng, s.cards); trail.push('손패 탭'); await tap(...p); await tap(...slot()); return; }
  if (roll < 0.74) { trail.push('길게 누르기'); await page.mouse.move(...at(...slot())); await page.mouse.down(); await page.waitForTimeout(480); await page.mouse.up(); return; }
  if (roll < 0.80) { // 주소창이 접히고 펴지는 정도, 또는 광고 칸 켜고 끄기
    trail.push('화면 크기');
    if (rng() < 0.5) await page.evaluate(() => { __game.adSlot.hide(); setTimeout(() => __game.adSlot.show(), 60); });
    else { await page.setViewportSize({ width: W, height: H - 40 }); await page.setViewportSize({ width: W, height: H }); }
    return;
  }
  // 선택 창, 상점, 떠나기, 건너뛰기, 도움말 버튼 자리 + 완전 무작위. 셋에 하나는 연타
  const p = pick(rng, [[225, 900], [540, 900], [855, 900], [540, 700], [540, 970], [540, 1240], [300, 780], [780, 780], [300, 1260], [780, 1260], [540, 1320], [540, 1610], [540, 1760], [540, 1760], [540, 1640], [540, 1640], [800, 1660]].map((q) => ov(...q)).concat([
    [720, view.bottomY], [330, view.bottomY], [880, view.swapY], [478, 126], [602, 126], anywhere(), anywhere()]));
  const n = rng() < 0.33 ? 2 + Math.floor(rng() * 3) : 1;
  trail.push(`탭 ${p.map(Math.round)}×${n}`); await tap(...p, n);
}

if (SHOTS) await mkdir(SHOTS, { recursive: true });
let acts = 0, runs = 0, maxDay = 0, stuck = false;
try {
  const boot = async (query) => {
    await page.goto(`${base}/${query}`);
    await page.waitForFunction(() => globalThis.__game?.scenes.currentName === 'title', null, { timeout: 60000 });
  };
  await boot('?dummy=1'); // 이미지가 하나도 없어도 부팅되는가
  await boot('?fast=1');
  await checkBoardTap();
  if (SEED % 2) await page.evaluate(() => localStorage.removeItem('spm.tutorialHide'));
  await boot('?fast=1');
  await page.evaluate(() => { __game.tweenConfig.base = 10; });
  const end = Date.now() + SEC * 1000;
  let sig = '', since = Date.now(), prevScene = '', shot = '';
  while (Date.now() < end && errors.length < 20) {
    const s = await state();
    if (s.scene === 'run' && prevScene !== 'run') runs++;
    prevScene = s.scene; maxDay = Math.max(maxDay, s.day);
    const now = JSON.stringify([s.scene, s.phase, s.day, s.hand, s.gold, s.hearts, s.round]);
    if (now !== sig) { sig = now; since = Date.now(); } else if (Date.now() - since > STUCK_MS) { stuck = true; report('멈춤', now); break; }
    const label = `${s.scene}_${s.phase}_${s.modals ? 'modal' : 'plain'}`;
    if (SHOTS && label !== shot) { shot = label; await page.screenshot({ path: `${SHOTS}/${String(acts).padStart(5, '0')}_d${s.day}_${label}.png` }); }
    await act(s); acts++;
    await page.waitForTimeout(rng() * 60);
  }
} catch (e) { report('도구', e.stack); }
if (SHOTS && errors.length) await page.screenshot({ path: `${SHOTS}/last.png` }).catch(() => {});
await browser.close(); server.kill();

const uniq = [...new Map(errors.map((e) => [e.split('\n').slice(0, 2).join('\n'), e])).values()];
for (const e of uniq) console.error(e);
console.log(`${ROOT}, 시드 ${SEED}, ${W}x${H}: 조작 ${acts}회, 런 ${runs}개, 최장 ${maxDay}일차, 오류 ${errors.length}건(종류 ${uniq.length})${stuck ? ', 멈춤' : ''}`);
if (acts < 5 || runs < 1) { console.error('게임을 시작하지 못함'); process.exit(1); }
process.exit(errors.length ? 1 : 0);
