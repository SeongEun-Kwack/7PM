// 효과음 간격·동시발음 제한 (가짜 AudioContext)
import test from 'node:test';
import assert from 'node:assert/strict';

let now = 1000, started = [], ctx, resumes = 0;
const on = {};
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
const node = () => ({
  gain: param(), frequency: param(), Q: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(),
  connect: (n) => n, start() { started.push(this); }, stop() {},
});
class FakeAudio {
  constructor() { ctx = this; this.state = 'running'; this.currentTime = 0; this.sampleRate = 100; this.destination = node(); }
  createGain() { return node(); }
  createOscillator() { return node(); }
  createBufferSource() { return node(); }
  createBiquadFilter() { return node(); }
  createDynamicsCompressor() { return node(); }
  createBuffer(_c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  resume() { resumes++; return Promise.reject(new Error('거부')); }
}
globalThis.window = { AudioContext: FakeAudio, addEventListener: (type, fn) => { on[type] = fn; } };
globalThis.document = { visibilityState: 'visible', addEventListener: (type, fn) => { on[type] = fn; } };
performance.now = () => now;

const { sfx } = await import('../src/core/sfx.js');
on.pointerdown();

const count = (fn) => { const n = started.length; fn(); return started.length - n; };
const endAll = () => { for (const s of started.splice(0)) s.onended(); now += 1000; };

test('종류별 최소 간격', () => {
  for (const [name, gap] of [['hit', 60], ['whoosh', 60], ['tick', 80], ['death', 90], ['coin', 40]]) {
    endAll();
    assert.ok(count(sfx[name]) > 0, name);
    now += gap - 1;
    assert.equal(count(sfx[name]), 0, `${name} 간격 안`);
    now += 1;
    assert.ok(count(sfx[name]) > 0, `${name} 간격 뒤`);
  }
});

test('보이스 12개 제한, 중요한 소리는 유지', () => {
  endAll();
  for (let i = 0; i < 20; i++) { sfx.click(); now += 40; }
  assert.equal(started.length, 12);
  assert.equal(count(sfx.victory), 9);
  assert.equal(count(sfx.defeat), 4);
  assert.equal(count(sfx.star), 7);
  assert.equal(count(sfx.defect), 2);
  now += 40;
  assert.equal(count(sfx.click), 0);
  endAll();
  assert.equal(count(sfx.click), 1);
});

test('멈춘 오디오는 입력·화면 복귀 때 다시 켠다', async () => {
  ctx.state = 'interrupted';
  resumes = 0;
  on.pointerdown(); on.pointerup(); on.visibilitychange();
  await new Promise((r) => setImmediate(r)); // 거부가 처리되지 않으면 여기서 실패
  assert.equal(resumes, 3);
  ctx.state = 'running';
  on.pointerdown();
  assert.equal(resumes, 3);
});

test('화면 코드가 부르는 효과음 이름이 모두 있다', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const src = new URL('../src/', import.meta.url);
  const names = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js'))
    .flatMap((f) => [...readFileSync(new URL(f, src), 'utf8').matchAll(/\bsfx\.(\w+)\(/g)].map((m) => m[1]));
  assert.ok(names.length > 50);
  assert.deepEqual([...new Set(names)].filter((n) => !(n in sfx)), []);
});
