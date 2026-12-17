// 저장소 추상화: 동기 메모리 캐시 + 교체 가능한 백엔드.
// 게임 코드는 항상 동기로 읽고 쓴다. 쓰기는 캐시에 즉시 반영하고 백엔드로 흘려보낸다.
// 백엔드 규격: { load(): Promise<Record<string,string>>, save(key, value|null): void|Promise }  (null = 삭제)
// 플랫폼 셸(Capacitor / Electron)은 globalThis.__7pmStorageBackend 를 설정하거나 initStorage(backend) 로 넘긴다.

// 이 게임이 쓰는 키 접두어 ('7pm.best14' '7pm.speed' '7pm.muted' / 'spm.*' 튜토리얼 플래그)
const PREFIXES = ['7pm.', 'spm.'];

const cache = new Map();
let backend = null;

/** 기본 백엔드: localStorage (사용 불가여도 예외 없이 동작) */
const localBackend = {
  async load() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && PREFIXES.some((p) => k.startsWith(p))) out[k] = localStorage.getItem(k);
      }
    } catch { /* 저장소 사용 불가 */ }
    return out;
  },
  save(key, value) {
    try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* 무시 */ }
  },
};

function persist(key, value) {
  if (!backend) return;
  try {
    const r = backend.save(key, value);
    if (r && typeof r.catch === 'function') r.catch(() => { /* 저장 실패는 무시 */ });
  } catch { /* 무시 */ }
}

/** 백엔드에서 전부 읽어 캐시를 채운다. 첫 씬 전에 한 번 await. */
export async function initStorage(b) {
  backend = b ?? globalThis.__7pmStorageBackend ?? localBackend;
  cache.clear();
  try {
    const all = await backend.load();
    for (const [k, v] of Object.entries(all ?? {})) if (typeof v === 'string') cache.set(k, v);
  } catch { /* 읽기 실패: 빈 상태로 시작 */ }
}

export const storage = {
  get(key) { return cache.has(key) ? cache.get(key) : null; },
  set(key, value) { value = String(value); cache.set(key, value); persist(key, value); },
  remove(key) { cache.delete(key); persist(key, null); },
  getJSON(key, fallback = null) {
    const s = cache.get(key);
    if (s == null) return fallback;
    try { return JSON.parse(s); } catch { return fallback; }
  },
  setJSON(key, obj) { this.set(key, JSON.stringify(obj)); },
};
