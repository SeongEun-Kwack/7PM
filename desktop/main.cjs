// Electron 메인 프로세스: 창 / app:// 프로토콜 / 세이브 파일 / Steam(steamworks.js)
'use strict';
const { app, BrowserWindow, protocol, net, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const SMOKE = app.isPackaged ? undefined : process.env.SEVENPM_SMOKE; // 스모크 테스트: 렌더러 콘솔을 stdout 으로 내고 N초 뒤 종료
const DIST = path.join(__dirname, '..', 'dist');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// ---- JSON 파일 헬퍼 (tmp + rename 으로 원자적 쓰기) -------------------------
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSONAtomic(file, obj, keepBackup = false) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  if (keepBackup) { try { fs.copyFileSync(file, file + '.bak'); } catch { /* 이전 파일 없음 */ } }
  fs.renameSync(tmp, file);
}
// 세이브 읽기: 본 파일이 깨졌으면 .corrupt-<ts> 로 보존하고 .bak 으로 복구, 둘 다 안 되면 빈 객체
function readSave(file) {
  let raw = null;
  try { raw = fs.readFileSync(file, 'utf8'); } catch { /* 없음 */ }
  if (raw === null) return {};
  try { return JSON.parse(raw); } catch (e) {
    console.error('[save] 세이브 파일 손상:', e.message);
    try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch { /* 무시 */ }
    try { const b = JSON.parse(fs.readFileSync(file + '.bak', 'utf8')); console.log('[save] .bak 으로 복구'); return b; } catch { return {}; }
  }
}

// ---- 세이브 (Steam Auto-Cloud 대상: <userData>/save/7pm-save.json) ----------
let saveFile, saveData = null, saveTimer = null;
function loadSave() {
  if (saveData) return saveData;
  const d = readSave(saveFile);
  saveData = d && typeof d === 'object' ? d : {};
  return saveData;
}
function flushSave() {
  clearTimeout(saveTimer); saveTimer = null;
  if (saveData) { try { writeJSONAtomic(saveFile, saveData, true); } catch (e) { console.error('[save]', e.message); } }
}

// ---- 창 설정 ------------------------------------------------------------
const MIN_W = 1280, MIN_H = 720, MAX_DIM = 8192;
function sanitizeSettings(s) {
  const o = {};
  if (!s || typeof s !== 'object') return o;
  const ok = (v, min) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= MAX_DIM;
  if (ok(s.width, MIN_W) && ok(s.height, MIN_H)) { o.width = Math.round(s.width); o.height = Math.round(s.height); }
  if (typeof s.fullscreen === 'boolean') o.fullscreen = s.fullscreen;
  return o;
}
let settingsFile, settings = {};
function saveSettings(win) {
  if (!win || win.isDestroyed()) return;
  settings.fullscreen = win.isFullScreen();
  if (!win.isFullScreen() && !win.isMinimized() && !win.isMaximized()) {
    const [width, height] = win.getSize();
    settings.width = width; settings.height = height;
  }
  try { writeJSONAtomic(settingsFile, settings); } catch { /* 무시 */ }
}

// ---- Steam --------------------------------------------------------------
const WINDOW_PRESETS = [[1280, 720], [1600, 900], [1920, 1080]];
let steam = null;
function initSteam() {
  try {
    let id = Number(process.env.STEAM_APP_ID);
    if (!id) {
      try { id = Number(fs.readFileSync(path.join(__dirname, 'steam_appid.txt'), 'utf8').trim()); } catch { /* 없음 */ }
    }
    if (!id) {
      if (app.isPackaged) { console.log('[steam] appId 미설정 — Steam 초기화 건너뜀'); return; }
      id = 480; // Spacewar (개발용)
    }
    const steamworks = require('steamworks.js');
    steam = steamworks.init(id);
    steamworks.electronEnableSteamOverlay();
    console.log('[steam] 초기화 완료, appId', id);
  } catch (e) {
    steam = null;
    console.log('[steam] 사용 불가 — Steam 없이 실행:', e.message ?? e);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: settings.width ?? 1600, height: settings.height ?? 900,
    minWidth: 1280, minHeight: 720,
    backgroundColor: '#07030c',
    title: '7 Princess Match',
    autoHideMenuBar: true,
    fullscreen: !!settings.fullscreen,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  win.removeMenu();
  // 외부 탐색/새 창 차단 (app:// 만 허용)
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://game/')) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  win.once('ready-to-show', () => win.show());
  const toggleFs = () => win.setFullScreen(!win.isFullScreen());
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { e.preventDefault(); toggleFs(); }
    else if (input.key === 'Escape') win.webContents.send('desktop:esc');
  });
  win.on('close', () => saveSettings(win));
  win.on('blur', () => win.webContents.send('desktop:focus', false));
  win.on('focus', () => win.webContents.send('desktop:focus', true));
  win.on('minimize', () => win.webContents.send('desktop:focus', false));
  win.on('restore', () => win.webContents.send('desktop:focus', true));
  if (SMOKE) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.level, e.message));
    win.webContents.on('render-process-gone', (_e, d) => console.log('[renderer gone]', d.reason));
    win.webContents.on('did-fail-load', (_e, c, d, u) => console.log('[load fail]', c, d, u));
  }
  if (SMOKE) setTimeout(() => win.webContents.executeJavaScript(
    "JSON.stringify({scene: window.__game?.scenes?.current?.constructor?.name, landscape: window.__game?.layout?.landscape, desktop: !!window.__7pmDesktop, w: innerWidth})")
    .then((r) => console.log('[smoke]', r)).catch((e) => console.log('[smoke] err', e.message)), 6000);
  win.loadURL('app://game/index.html');
  return win;
}

app.whenReady().then(() => {
  const ud = app.getPath('userData');
  saveFile = path.join(ud, 'save', '7pm-save.json');
  settingsFile = path.join(ud, 'settings.json');
  settings = sanitizeSettings(readJSON(settingsFile, {}));

  // dist/ 를 app://game/ 으로 서빙 (ES 모듈·importmap·fetch 가 file:// 에서는 막히므로)
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
  protocol.handle('app', async (req) => {
    let p;
    try {
      const u = new URL(req.url);
      if (u.hostname !== 'game') return new Response('forbidden', { status: 403 });
      p = decodeURIComponent(u.pathname);
    } catch { return new Response('bad request', { status: 400 }); }
    if (p.includes('\0')) return new Response('bad request', { status: 400 });
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(DIST, p));
    if (!file.startsWith(DIST + path.sep)) return new Response('forbidden', { status: 403 });
    try {
      const res = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(res.headers);
      headers.set('content-type', MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
      return new Response(res.body, { status: res.status, headers });
    } catch { return new Response('not found', { status: 404 }); }
  });

  ipcMain.handle('save:load', () => loadSave());
  ipcMain.handle('save:set', (_e, key, value) => {
    if (typeof key !== 'string' || !/^(7pm|spm)\./.test(key)) return false;
    const d = loadSave();
    if (value === null) delete d[key]; else d[key] = String(value);
    clearTimeout(saveTimer); saveTimer = setTimeout(flushSave, 300);
    return true;
  });
  // 설정 메뉴: 전체화면 · 창 크기 프리셋 (허용된 값만 처리, settings.json 에 저장)
  const winOf = (e) => BrowserWindow.fromWebContents(e.sender);
  const stateOf = (win) => { const [w, h] = win.getContentSize(); return { fullscreen: win.isFullScreen(), width: w, height: h }; };
  ipcMain.handle('desktop:getWindowState', (e) => { const win = winOf(e); return win ? stateOf(win) : null; });
  ipcMain.handle('desktop:setFullScreen', (e, on) => {
    const win = winOf(e);
    if (!win || typeof on !== 'boolean') return null;
    win.setFullScreen(on);
    settings.fullscreen = on;
    try { writeJSONAtomic(settingsFile, settings); } catch { /* 무시 */ }
    return { ...stateOf(win), fullscreen: on };
  });
  ipcMain.handle('desktop:setWindowSize', (e, w, h) => {
    const win = winOf(e);
    if (!win || !WINDOW_PRESETS.some(([pw, ph]) => pw === w && ph === h)) return null;
    if (win.isFullScreen()) win.setFullScreen(false);
    if (win.isMaximized()) win.unmaximize();
    win.setContentSize(w, h);
    win.center();
    settings.fullscreen = false;
    saveSettings(win);
    return stateOf(win);
  });
  ipcMain.handle('steam:unlock', (_e, id) => {
    try { return !!(steam && typeof id === 'string' && steam.achievement.activate(id)); } catch { return false; }
  });
  ipcMain.handle('app:quitConfirm', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const { response } = await dialog.showMessageBox(win, { type: 'question', buttons: ['종료', '취소'], defaultId: 1, cancelId: 1, message: '게임을 종료할까요?' });
    if (response === 0) app.quit();
  });
  ipcMain.on('steam:available', (e) => { e.returnValue = !!steam; }); // preload 가 동기로 한 번 조회

  initSteam();
  Menu.setApplicationMenu(null);
  const win = createWindow();
  if (SMOKE) setTimeout(() => app.quit(), Number(SMOKE) * 1000 || 8000);
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
});

app.on('before-quit', flushSave);
app.on('window-all-closed', () => { flushSave(); app.quit(); });
