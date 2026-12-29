// 초소형 WebAudio 신스 효과음 (파일 없음). 첫 사용자 입력 때 오디오 시작. 배경음악(bgm.js)의 출력 통로도 여기서 만든다.
let ctx = null, master = null, noiseBuf = null, bgmBus = null, bgmDuck = null;
let muted = false;
try { muted = localStorage.getItem('7pm.muted') === '1'; } catch { /* 저장소 없음 */ }

// 같은 소리 최소 간격(ms). 코인(fx.coins)은 70ms 간격이라 40ms에 안 걸린다
const GAP = { hit: 60, whoosh: 60, tick: 80, death: 90, turn: 80, cannon: 60 }, GAP_DEFAULT = 40;
const MAX_VOICES = 12;
const KEEP = new Set(['victory', 'defeat', 'star', 'defect', 'crowned', 'runOver', 'bossBell']); // 넘쳐도 안 버림
const DUCK = new Set(['star', 'bossBell', 'victory', 'defeat']); // 울리는 동안 배경음악을 절반으로
const BGM_LEVEL = 0.27; // 배경음악 음량 [제안]
const listeners = [];
const lastAt = {};
let voices = 0, keep = false;

// 컴프레서: 겹쳐서 커질 때만 누른다
const THRESHOLD = -8, RATIO = 4;

// 멈춘(suspended·interrupted) 오디오 다시 켜기
function resume() {
  if (ctx && ctx.state !== 'running') ctx.resume()?.catch(() => { /* 다음 입력에서 재시도 */ });
}

function initAudio() {
  if (ctx) { resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.45;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = THRESHOLD;
  comp.ratio.value = RATIO;
  comp.knee.value = 0;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  const trim = ctx.createGain(); // 컴프레서의 자동 메이크업 게인을 상쇄해 원래 음량 유지
  trim.gain.value = 10 ** (THRESHOLD * (1 - 1 / RATIO) * 0.6 / 20);
  master.connect(comp).connect(trim).connect(ctx.destination);
  bgmDuck = ctx.createGain();
  bgmBus = ctx.createGain();
  bgmBus.gain.value = muted ? 0 : BGM_LEVEL;
  bgmBus.connect(bgmDuck).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  resume();
  notify();
}

function notify() { if (ctx) for (const fn of listeners) fn({ ctx, bgmBus }); }
/** 오디오가 켜지거나 음소거가 풀릴 때 부른다 (배경음악용) */
export function onAudio(fn) { listeners.push(fn); if (ctx) fn({ ctx, bgmBus }); }

// 첫 입력에서 시작, 앱에 돌아온 뒤에도 입력마다 확인
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', initAudio, true);
  window.addEventListener('pointerup', initAudio, true);
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resume();
    else ctx?.suspend?.()?.catch(() => { /* 이미 멈춤 */ }); // 앱을 나가면 배경음악도 멈춘다
  });
}

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('7pm.muted', m ? '1' : '0'); } catch { /* 무시 */ }
  if (master) { master.gain.value = m ? 0 : 0.45; bgmBus.gain.value = m ? 0 : BGM_LEVEL; }
  if (!m) notify();
}

const full = () => !keep && voices >= MAX_VOICES;
function hold(src) { voices++; src.onended = () => { voices--; }; }

/** 단음: 주파수 f(Hz), 길이 dur(s) */
function tone(f, dur, { type = 'sine', vol = 0.25, slide = 0, delay = 0, attack = 0.005 } = {}) {
  if (!ctx || muted || full()) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  hold(o);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

/** 노이즈 버스트 (필터 통과) */
function noise(dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'lowpass', delay = 0, sweep = 0 } = {}) {
  if (!ctx || muted || full()) return;
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master);
  hold(s);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

const SOUNDS = {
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

// 용도별 이름. 전용 소리를 만들기 전에는 기존 소리를 빌려 쓴다.
// 새 소리를 만들면 해당 줄만 SOUNDS 의 진짜 합성음으로 바꾼다 (부르는 쪽은 그대로)
const STAND_IN = {
  deny: 'click', close: 'click', pickup: 'draw', heartbreak: ['hit', 0.6],
  turn: 'tick', battleStart: 'tick', rival: 'chime', bossBell: 'chime', cast: 'chime', buff: 'heal',
  desert: 'defect', cannon: 'whoosh', crowned: 'victory', runOver: 'defeat',
  // 지금까지 소리가 없던 사건: 전용 소리가 생길 때까지 무음
  sacrifice: null, curse: null, loyaltyDown: null, advance: null, rewind: null, drawGame: null,
};
for (const [name, from] of Object.entries(STAND_IN)) {
  const [src, ...args] = [from].flat();
  SOUNDS[name] = src ? () => SOUNDS[src](...args) : () => {};
}

export const sfx = Object.fromEntries(Object.entries(SOUNDS).map(([name, play]) => [name, (...args) => {
  if (!ctx || muted) return;
  const now = performance.now();
  if (now - lastAt[name] < (GAP[name] ?? GAP_DEFAULT)) return; // 처음엔 NaN이라 통과
  lastAt[name] = now;
  if (DUCK.has(name)) {
    const g = bgmDuck.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.5, t, 0.03);
    g.setTargetAtTime(1, t + 1, 0.2);
  }
  keep = KEEP.has(name);
  play(...args);
}]));
