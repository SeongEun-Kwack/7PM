// 배경음악: 한 번에 한 곡, 반복 구간(assets/audio/tracks.json)을 끊김 없이 되풀이한다.
// 곡은 필요할 때 받고, 파일이 없거나 실패하면 무음으로 넘어간다. 음소거와 앱 전환은 sfx.js 가 맡는다.
import { onAudio, isMuted } from './sfx.js';

const DIR = 'assets/audio/';
const KEEP_DECODED = 2;    // 풀어 둔 곡 수 (90초 한 곡이 약 32MB)
let ctx = null, bus = null;
let tracks = null;         // tracks.json (한 번만 읽는다)
const decoded = new Map(); // key → Promise<AudioBuffer>, 오래된 것부터
let want = null, fadeIn = 0.8;
let now = null;            // { key, src, gain }

const getTracks = () => (tracks ??= fetch(`${DIR}tracks.json`).then((r) => {
  if (!r.ok) throw new Error(`tracks.json ${r.status}`);
  return r.json();
}).catch((e) => { tracks = null; throw e; }));

function load(key, file) {
  const hit = decoded.get(key);
  decoded.delete(key);
  const p = hit ?? fetch(DIR + file).then((r) => {
    if (!r.ok) throw new Error(`${file} ${r.status}`);
    return r.arrayBuffer();
  }).then((b) => ctx.decodeAudioData(b));
  decoded.set(key, p);
  if (!hit) p.catch(() => { if (decoded.get(key) === p) decoded.delete(key); }); // 다음 요청에서 다시 받는다
  while (decoded.size > KEEP_DECODED) decoded.delete(decoded.keys().next().value);
  return p;
}

function release(fade) {
  if (!now) return;
  const { src, gain } = now, t = ctx.currentTime;
  now = null;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setTargetAtTime(0, t, Math.max(0.01, fade / 4));
  src.stop(t + fade + 0.1);
}

/** 원하는 곡(want)과 실제로 나는 곡을 맞춘다. 받는 사이에 요청이 바뀌면 마지막 요청이 이긴다 */
async function sync() {
  if (!ctx || !want || isMuted() || now?.key === want) return;
  const key = want;
  try {
    const t = (await getTracks())[key];
    if (!t || want !== key) return;
    const buffer = await load(key, t.file);
    if (want !== key || now?.key === key || isMuted()) return;
    release(fadeIn);
    const src = ctx.createBufferSource(), gain = ctx.createGain(), at = ctx.currentTime;
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = t.loopStart ?? 0;
    src.loopEnd = t.loopEnd ?? buffer.duration;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(t.gain ?? 1, at, Math.max(0.01, fadeIn / 4));
    src.connect(gain).connect(bus);
    src.start(at, src.loopStart);
    now = { key, src, gain };
  } catch (e) {
    console.warn('[bgm]', key, e?.message ?? e);
    if (want === key) release(0.5); // 앞 곡이 엉뚱한 장면에 남지 않게
  }
}

/** 곡을 바꾼다. 이미 나오는 곡이면 그대로 이어진다 */
export function playBgm(key, { fade = 0.8 } = {}) { want = key; fadeIn = fade; void sync(); }

/** 곧 쓸 곡을 미리 받아 둔다 (전투가 짧아도 음악이 늦지 않게) */
export async function preloadBgm(key) {
  if (!ctx || isMuted()) return;
  try { const t = (await getTracks())[key]; if (t) await load(key, t.file); } catch { /* 쓸 때 다시 받는다 */ }
}

export function stopBgm({ fade = 0.8 } = {}) { want = null; release(fade); }

// 첫 터치로 오디오가 켜졌을 때, 음소거를 풀었을 때 다시 맞춘다
onAudio((audio) => { ctx = audio.ctx; bus = audio.bgmBus; void sync(); });
