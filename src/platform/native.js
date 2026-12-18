// 네이티브 셸(Capacitor Android) 연결. 번들러가 없으므로 npm import 대신 window.Capacitor 를 쓴다.
// 일반 브라우저에서는 window.Capacitor 가 없어서 아무 일도 하지 않는다 (no-op).
//
// 플러그인 접근: Capacitor 네이티브 브리지(native-bridge.js)가 WebView 에 window.Capacitor 를 주입하고,
// 앱에 등록된 플러그인(@capacitor/app, @capacitor/preferences 등 — `npx cap sync` 가 android 쪽에 등록)을
// `Capacitor.Plugins.<Name>` 으로 노출한다. 그래서 JS 쪽 import 없이 바로 호출할 수 있다.
// 반드시 main.js 의 첫 import 여야 한다 (initStorage 가 백엔드를 고르기 전에 실행되도록).

const cap = globalThis.Capacitor;
const native = !!cap?.isNativePlatform?.();

if (native) {
  const P = cap.Plugins ?? {};
  const PREFIXES = ['7pm.', 'spm.'];
  const own = (k) => PREFIXES.some((p) => k.startsWith(p));
  const Prefs = P.Preferences;

  if (Prefs) {
    globalThis.__7pmStorageBackend = {
      async load() {
        const out = {};
        const { keys } = await Prefs.keys();
        for (const key of keys.filter(own)) {
          const { value } = await Prefs.get({ key });
          if (typeof value === 'string') out[key] = value;
        }
        // 1회 이전: Preferences 가 비어 있고 WebView localStorage 에 옛 데이터가 있으면 복사
        if (!Object.keys(out).length) {
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k && own(k)) {
                const v = localStorage.getItem(k);
                out[k] = v;
                await Prefs.set({ key: k, value: v });
              }
            }
          } catch { /* localStorage 사용 불가 */ }
        }
        return out;
      },
      save(key, value) {
        return value === null ? Prefs.remove({ key }) : Prefs.set({ key, value });
      },
    };
  }

  const App = P.App;
  if (App) {
    // 백그라운드 ↔ 포그라운드: 렌더 루프/오디오 정지
    App.addListener('pause', () => window.__7pmLifecycle?.pauseGame('app'));
    App.addListener('resume', () => window.__7pmLifecycle?.resumeGame('app'));

    // 뒤로가기: 게임이 처리하면 끝, 아니면(타이틀) 한 번 더 눌러 종료
    let lastBack = 0;
    App.addListener('backButton', () => {
      if (window.__7pmBack?.()) return;
      const now = Date.now();
      if (now - lastBack < 2000) { App.exitApp(); return; }
      lastBack = now;
      // 안내는 DOM 토스트(게임 캔버스와 무관)
      const el = document.createElement('div');
      el.textContent = '한 번 더 누르면 종료돼요';
      el.style.cssText = 'position:fixed;left:50%;bottom:12%;transform:translateX(-50%);padding:12px 22px;border-radius:24px;background:rgba(10,4,16,.9);color:#f3e6c4;font:600 16px sans-serif;z-index:9999;pointer-events:none';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1800);
    });
  }
}

// ---- 데스크톱 셸 (Electron, Steam) ------------------------------------------
// preload 가 contextBridge 로 window.__7pmDesktop 을 노출한다. 일반 브라우저/Capacitor 에서는 없음 → no-op.
const desk = globalThis.__7pmDesktop;
if (desk) {
  const PREFIXES = ['7pm.', 'spm.'];
  const own = (k) => PREFIXES.some((p) => k.startsWith(p));
  globalThis.__7pmStorageBackend = {
    async load() {
      const out = { ...(await desk.loadSave()) };
      // 1회 이전: 세이브 파일이 비어 있고 localStorage 에 옛 데이터가 있으면 복사
      if (!Object.keys(out).length) {
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && own(k)) { out[k] = localStorage.getItem(k); desk.saveSet(k, out[k]); }
          }
        } catch { /* localStorage 사용 불가 */ }
      }
      return out;
    },
    save(key, value) { return desk.saveSet(key, value); },
  };
  // 창이 포커스를 잃으면(알트탭/최소화) 렌더·오디오 정지
  desk.onFocus((on) => (on ? window.__7pmLifecycle?.resumeGame('app') : window.__7pmLifecycle?.pauseGame('app')));
  // Esc: 게임이 처리(모달 닫기·타이틀 확인)하면 끝, 아니면(타이틀) 종료 확인
  desk.onEsc(() => { if (!window.__7pmBack?.()) desk.quitConfirm(); });
}
