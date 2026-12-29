// 배경음악: 파일과 반복 구간, 곡 전환 순서, 실패 처리 (가짜 AudioContext)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const audio = new URL('../assets/audio/', import.meta.url);
const tracks = JSON.parse(readFileSync(new URL('tracks.json', audio), 'utf8'));
const on = {}, live = new Set(), fetched = [], waiting = {};
const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}, exponentialRampToValueAtTime() {} });
const node = () => ({ gain: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(), connect: (n) => n });
class FakeAudio {
  constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 100; this.destination = node(); }
  createGain() { return node(); }
  createDynamicsCompressor() { return node(); }
  createBuffer(_c, n) { return { getChannelData: () => new Float32Array(n) }; }
  createBufferSource() { const s = { connect: (n) => n, start: () => live.add(s), stop: () => live.delete(s) }; return s; }
  decodeAudioData(b) { return Promise.resolve({ duration: 90, name: b.name }); }
  resume() { return Promise.resolve(); }
}
globalThis.window = { AudioContext: FakeAudio, addEventListener: (type, fn) => { on[type] = fn; } };
globalThis.document = { visibilityState: 'visible', addEventListener() {} };
let broken = '';
globalThis.fetch = async (url) => {
  if (url.endsWith('tracks.json')) return { ok: true, json: async () => tracks };
  fetched.push(url);
  await waiting[url];
  return { ok: !broken || !url.endsWith(broken), status: 404, arrayBuffer: async () => ({ name: url.split('/').pop() }) };
};
const { playBgm, preloadBgm, stopBgm } = await import('../src/core/bgm.js');
const { setMuted } = await import('../src/core/sfx.js');
const settle = () => new Promise((r) => setTimeout(r, 5));
const playing = () => [...live].map((s) => s.buffer.name);

test('곡 파일이 있고 반복 구간이 올바르다', () => {
  for (const [key, t] of Object.entries(tracks)) {
    assert.ok(existsSync(new URL(t.file, audio)), t.file);
    assert.ok(t.loopStart > 0 && t.loopEnd > t.loopStart + 30, key);
  }
  const src = new URL('../src/', import.meta.url);
  const used = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('Scene.js'))
    .flatMap((f) => readFileSync(new URL(f, src), 'utf8').split('\n').filter((l) => /loadBgm\(|playBgm\(/.test(l)))
    .flatMap((l) => [...l.matchAll(/'(\w+)'/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(used)].sort(), Object.keys(tracks).sort());
});

test('첫 터치 뒤에 시작하고, 같은 곡은 다시 시작하지 않는다', async () => {
  playBgm('title'); await settle();
  assert.equal(fetched.length, 0);
  on.pointerdown(); await settle();
  assert.deepEqual(playing(), ['title.mp3']);
  const [s] = live;
  assert.ok(s.loop && s.loopEnd === tracks.title.loopEnd);
  playBgm('title'); await settle();
  assert.deepEqual([...live], [s]);
});

test('빠르게 바꾸면 마지막 요청이 이긴다', async () => {
  let go; waiting['assets/audio/battle.mp3'] = new Promise((r) => { go = r; });
  playBgm('battle'); await settle();
  playBgm('prep'); await settle();
  go(); await settle();
  assert.deepEqual(playing(), ['prep.mp3']);
  playBgm('event'); stopBgm(); await settle();
  assert.deepEqual(playing(), []);
});

test('미리 받은 곡은 다시 받지 않는다', async () => {
  await preloadBgm('battle');
  const n = fetched.length;
  playBgm('battle'); await settle();
  assert.equal(fetched.length, n);
  assert.deepEqual(playing(), ['battle.mp3']);
  stopBgm();
});

test('음소거 중에는 받지 않고, 풀면 이어서 튼다', async () => {
  setMuted(true);
  const n = fetched.length;
  playBgm('boss'); await settle();
  assert.equal(fetched.length, n);
  setMuted(false); await settle();
  assert.deepEqual(playing(), ['boss.mp3']);
});

test('파일을 못 받으면 앞 곡을 멈추고 무음으로 계속한다', async () => {
  broken = 'title.mp3';
  playBgm('title'); await settle();
  assert.deepEqual(playing(), []);
  broken = '';
  playBgm('title'); await settle();
  assert.deepEqual(playing(), ['title.mp3']);
});
