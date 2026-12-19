// 초소형 WebAudio 신스 효과음 (파일 없음). 첫 사용자 입력 때 오디오 시작.
import { storage } from './storage.js';
let ctx = null, master = null, noiseBuf = null;
let muted = null; // 첫 사용 때 storage 에서 읽음 (initStorage 이후)
let volume = null; // 0..1 (기본 1), 첫 사용 때 읽음
const BASE_GAIN = 0.45;
const gainNow = () => (isMuted() ? 0 : BASE_GAIN * getVolume());

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = gainNow();
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// 첫 입력에서 자동 시작
if (typeof window !== 'undefined') {
  const start = () => { initAudio(); window.removeEventListener('pointerdown', start); };
  window.addEventListener('pointerdown', start);
}

/** 오디오 컨텍스트 일시정지/재개 (lifecycle.js 에서 사용) */
export function suspendAudio() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); }

export const isMuted = () => (muted ??= storage.get('7pm.muted') === '1');
export function setMuted(m) {
  muted = m;
  storage.set('7pm.muted', m ? '1' : '0');
  if (master) master.gain.value = gainNow();
}

/** 효과음 음량 0..1 ('7pm.volume' 에 0~100 정수로 저장) */
export function getVolume() {
  if (volume == null) {
    const n = Number(storage.get('7pm.volume'));
    volume = storage.get('7pm.volume') != null && Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : 1;
  }
  return volume;
}
export function setVolume(v) {
  volume = Math.min(1, Math.max(0, v));
  storage.set('7pm.volume', String(Math.round(volume * 100)));
  if (master) master.gain.value = gainNow();
}

/** 단음: 주파수 f(Hz), 길이 dur(s) */
function tone(f, dur, { type = 'sine', vol = 0.25, slide = 0, delay = 0, attack = 0.005 } = {}) {
  if (!ctx || isMuted()) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

/** 노이즈 버스트 (필터 통과) */
function noise(dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'lowpass', delay = 0, sweep = 0 } = {}) {
  if (!ctx || isMuted()) return;
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

export const sfx = {
  click() { tone(880, 0.05, { type: 'triangle', vol: 0.12 }); },
  draw() { noise(0.12, { vol: 0.18, freq: 3000, type: 'bandpass', sweep: 6000 }); },
  flip() { noise(0.08, { vol: 0.2, freq: 2500, type: 'bandpass' }); tone(1200, 0.06, { type: 'triangle', vol: 0.06, delay: 0.03 }); },
  place() { tone(180, 0.12, { type: 'sine', vol: 0.35, slide: 90 }); noise(0.06, { vol: 0.15, freq: 800 }); },
  match(level = 2) { // 상승 아르페지오 (레벨이 높을수록 높게)
    const base = 72 + Math.min(12, level);
    [0, 4, 7, 12].forEach((n, i) => tone(NOTE(base + n), 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.06 }));
  },
  star() {
    [0, 4, 7, 11, 14, 19].forEach((n, i) => tone(NOTE(79 + n), 0.4, { type: 'sine', vol: 0.14, delay: i * 0.07 }));
    noise(0.8, { vol: 0.08, freq: 6000, type: 'highpass', delay: 0.1 });
  },
  hit(power = 0.5) {
    noise(0.1 + power * 0.12, { vol: 0.25 + power * 0.25, freq: 900 + power * 600, sweep: 200 });
    tone(140 - power * 50, 0.12, { type: 'square', vol: 0.08 + power * 0.08, slide: 50 });
  },
  block() { tone(1400, 0.18, { type: 'triangle', vol: 0.14 }); tone(2100, 0.25, { type: 'sine', vol: 0.08, delay: 0.02 }); },
  death() { noise(0.45, { vol: 0.3, freq: 2000, sweep: 120 }); tone(220, 0.4, { type: 'sawtooth', vol: 0.06, slide: 55 }); },
  coin() { tone(NOTE(88), 0.07, { type: 'square', vol: 0.06 }); tone(NOTE(93), 0.18, { type: 'square', vol: 0.06, delay: 0.06 }); },
  defect() { tone(NOTE(84), 0.6, { type: 'triangle', vol: 0.14, slide: NOTE(60) }); noise(0.05, { vol: 0.2, freq: 5000, type: 'highpass' }); },
  heal() { [0, 7, 12].forEach((n, i) => tone(NOTE(84 + n), 0.25, { type: 'sine', vol: 0.08, delay: i * 0.05 })); },
  tick() { tone(2400, 0.025, { type: 'square', vol: 0.05 }); },
  whoosh() { noise(0.18, { vol: 0.12, freq: 400, type: 'bandpass', sweep: 2400 }); },
  chime() { tone(NOTE(81), 0.8, { type: 'sine', vol: 0.12 }); tone(NOTE(88), 0.8, { type: 'sine', vol: 0.08, delay: 0.12 }); },
  victory() {
    [[72, 0], [76, 0.12], [79, 0.24], [84, 0.4], [79, 0.58], [84, 0.7]].forEach(([n, d]) => tone(NOTE(n), 0.35, { type: 'triangle', vol: 0.16, delay: d }));
    [60, 64, 67].forEach((n) => tone(NOTE(n), 1.2, { type: 'sine', vol: 0.08, delay: 0.7 }));
  },
  defeat() { [[67, 0], [63, 0.25], [60, 0.5], [55, 0.8]].forEach(([n, d]) => tone(NOTE(n), 0.5, { type: 'sine', vol: 0.14, delay: d })); },
};
