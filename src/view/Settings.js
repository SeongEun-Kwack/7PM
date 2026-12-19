// 설정 메뉴 (모달): 음량·음소거 · 전투 배속 · 화면 방향 · (데스크톱) 전체화면/창 크기 · 도움말·기록 초기화 · 버전
// 세로는 한 열, 가로는 두 열로 배치한다 (pick). 열려 있는 모달이 있는 레이어에서는 열지 않는다.
import { Container, Graphics } from 'pixi.js';
import { sfx, isMuted, setMuted, getVolume, setVolume } from '../core/sfx.js';
import { storage } from '../core/storage.js';
import { getBattleSpeed, setBattleSpeed, SPEEDS } from '../core/prefs.js';
import { VERSION } from '../data/version.js';
import { C } from './theme.js';
import { STAGE, pick, LAYOUT_KEY } from './layout.js';
import { makeText, makePanel, makeButton, makeCloseX, toast } from './ui.js';
import { modal, hasOpenModal } from './overlays.js';

const WINDOW_SIZES = [[1280, 720], [1600, 900], [1920, 1080]];
const LAYOUT_MODES = ['auto', 'landscape', 'portrait'];
const ROW_H = 160; // 한 항목(라벨 + 컨트롤) 높이
const CTRL_H = 76;

const isAndroidNative = () => !!globalThis.Capacitor?.isNativePlatform?.();
const desktop = () => {
  const d = globalThis.__7pmDesktop;
  return d && typeof d.setFullScreen === 'function' ? d : null;
};

/** 분할 선택 컨트롤. set(i) 로 표시만 바꾸고, 탭하면 onChange(i). i=-1 이면 선택 없음 */
function segmented(w, labels, index, onChange) {
  const c = /** @type {any} */ (new Container());
  const n = labels.length, sw = w / n;
  const cells = labels.map((label, i) => {
    const cell = new Container();
    cell.position.set(-w / 2 + sw * (i + 0.5), 0);
    const g = new Graphics();
    const t = makeText(label, { size: 34, bold: true, fill: C.ink });
    cell.addChild(g, t);
    cell.eventMode = 'static'; cell.cursor = 'pointer';
    cell.hitArea = { contains: (x, y) => Math.abs(x) <= sw / 2 && Math.abs(y) <= CTRL_H / 2 };
    cell.on('pointertap', () => { sfx.click(); onChange(i); });
    c.addChild(cell);
    return { g, t };
  });
  c.set = (sel) => {
    cells.forEach(({ g, t }, i) => {
      const on = i === sel;
      g.clear().roundRect(-sw / 2 + 3, -CTRL_H / 2, sw - 6, CTRL_H, 16)
        .fill({ color: on ? C.wine : 0xeadbb8 }).stroke({ color: on ? C.gold : C.goldDark, width: on ? 3 : 2 });
      t.style.fill = on ? C.goldLight : C.ink;
    });
  };
  c.set(index);
  return c;
}

/** 확인 창: 예/아니오 → Promise<boolean>. 뒤로가기/Esc = 아니오 */
function confirmBox(layer, title, sub, { no: noLabel = '아니오', yes: yesLabel = '예' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; m.close(); resolve(v); };
    const m = modal(layer, { dim: 0.85, backClose: () => finish(false) });
    const cx = STAGE.w / 2, cy = STAGE.h / 2;
    const panel = makePanel(pick(860, 900), sub ? 520 : 440);
    panel.position.set(cx, cy);
    const t = makeText(title, { size: 46, bold: true, fill: C.ink, wrap: 740 });
    t.position.set(cx, cy - (sub ? 130 : 70));
    m.addChild(panel, t);
    if (sub) {
      const s = makeText(sub, { size: 32, fill: C.ink, wrap: 740 });
      s.position.set(cx, cy - 20);
      m.addChild(s);
    }
    const by = cy + (sub ? 150 : 110);
    const no = makeButton(noLabel, { width: 320, height: 104, size: 40, variant: 'secondary', onTap: () => finish(false) });
    const yes = makeButton(yesLabel, { width: 320, height: 104, size: 40, variant: yesLabel === '예' ? 'primary' : 'danger', onTap: () => finish(true) });
    no.position.set(cx - 190, by); yes.position.set(cx + 190, by);
    m.addChild(no, yes);
  });
}

/** 음량 슬라이더(0~100%, 10단위) + 퍼센트 + 음소거 토글. w = 한 줄 너비 */
function volumeRow(w) {
  const c = new Container();
  const sw = w - 360, x0 = -w / 2;
  const track = new Container();
  track.position.set(x0, 0);
  const g = new Graphics();
  track.addChild(g);
  const pct = makeText('', { size: 34, bold: true, fill: C.ink });
  pct.position.set(x0 + sw + 95, 0);
  const mute = new Container();
  mute.position.set(w / 2 - 88, 0);
  const mg = new Graphics();
  const mt = makeText('음소거', { size: 32, bold: true, fill: C.ink });
  mute.addChild(mg, mt);
  mute.eventMode = 'static'; mute.cursor = 'pointer';
  mute.hitArea = { contains: (x, y) => Math.abs(x) <= 88 && Math.abs(y) <= CTRL_H / 2 };

  const paint = () => {
    const v = getVolume(), m = isMuted(), kx = sw * v;
    g.clear()
      .roundRect(0, -9, sw, 18, 9).fill({ color: 0x7a5a1e, alpha: 0.35 }).stroke({ color: C.goldDark, width: 2 })
      .roundRect(0, -9, Math.max(0, kx), 18, 9).fill({ color: m ? 0x9a8a78 : C.gold })
      .circle(kx, 0, 28).fill({ color: m ? 0xbdb09c : C.wine }).stroke({ color: C.goldLight, width: 4 });
    pct.text = `${Math.round(v * 100)}%`;
    mg.clear().roundRect(-84, -CTRL_H / 2, 168, CTRL_H, 16)
      .fill({ color: m ? C.wine : 0xeadbb8 }).stroke({ color: m ? C.gold : C.goldDark, width: m ? 3 : 2 });
    mt.text = m ? '음소거 중' : '음소거';
    mt.style.fill = m ? C.goldLight : C.ink;
  };
  paint();

  // 탭/드래그: 10% 단위로 맞춘다. 값이 바뀔 때만 미리듣기
  const hit = new Container();
  hit.position.set(x0, 0);
  hit.eventMode = 'static'; hit.cursor = 'pointer';
  hit.hitArea = { contains: (x, y) => x >= -34 && x <= sw + 34 && Math.abs(y) <= 44 };
  let dragging = false;
  const apply = (e) => {
    const lx = hit.toLocal(e.global).x;
    const v = Math.round(Math.min(1, Math.max(0, lx / sw)) * 10) / 10;
    if (v === getVolume()) return;
    setVolume(v);
    if (isMuted() && v > 0) setMuted(false); // 소리를 올리면 음소거 해제
    paint();
    sfx.coin(); // 미리듣기
  };
  hit.on('pointerdown', (e) => { dragging = true; apply(e); });
  hit.on('globalpointermove', (e) => { if (dragging) apply(e); });
  const end = () => { dragging = false; };
  for (const ev of ['pointerup', 'pointerupoutside', 'pointercancel']) hit.on(ev, end);
  mute.on('pointertap', () => { setMuted(!isMuted()); paint(); sfx.click(); });

  c.addChild(track, hit, pct, mute);
  return c;
}

/** 현재 세션이 어떤 방향으로 떠 있든 '저장된' 화면 방향 선택 */
const savedLayoutMode = () => { const v = storage.get(LAYOUT_KEY); return LAYOUT_MODES.includes(v) ? v : 'auto'; };

/** 방향 설정을 바꾼 뒤 새로고침 (?layout= 쿼리가 있으면 제거해 설정이 적용되게 한다) */
function reloadWithoutLayoutQuery() {
  const u = new URL(location.href);
  u.searchParams.delete('layout');
  if (u.href === location.href) location.reload(); else location.href = u.href;
}

/**
 * 설정 모달을 연다. 닫히면 resolve. 같은 레이어에 다른 모달이 열려 있으면 아무것도 하지 않고 바로 resolve.
 * @param {import('pixi.js').Container} layer
 * @param {{inRun?: boolean}} [ctx]
 */
export function openSettings(layer, ctx = {}) {
  if (hasOpenModal(layer)) return Promise.resolve();
  return new Promise((resolve) => {
    const m = modal(layer, { dim: 0.85, backClose: () => close() });
    const close = () => { m.close().then(resolve); };
    const cx = STAGE.w / 2;
    const desk = desktop();
    const landscape = STAGE.landscape;
    const rowW = pick(760, 680);

    /** @type {{label:string, make:() => any}[]} */
    const items = [];
    items.push({ label: '효과음 음량', make: () => volumeRow(rowW) });

    items.push({
      label: '기본 전투 배속', make: () => {
        const seg = segmented(rowW, SPEEDS.map((s) => `×${s}`), SPEEDS.indexOf(getBattleSpeed()), (i) => { setBattleSpeed(SPEEDS[i]); seg.set(i); });
        return seg;
      },
    });

    if (!isAndroidNative()) {
      items.push({
        label: '화면 방향', make: () => {
          const names = { auto: '자동', landscape: '가로', portrait: '세로' };
          const seg = segmented(rowW, LAYOUT_MODES.map((k) => names[k]), LAYOUT_MODES.indexOf(savedLayoutMode()), async (i) => {
            const next = LAYOUT_MODES[i];
            if (next === savedLayoutMode()) return;
            const ok = await confirmBox(layer, '화면 방향을 바꿀까요?', ctx.inRun ? '게임을 다시 시작하며, 진행 중인 판은 저장되지 않아요.' : '적용을 위해 게임을 다시 시작해요.');
            if (!ok) return;
            storage.set(LAYOUT_KEY, next);
            reloadWithoutLayoutQuery();
          });
          return seg;
        },
      });
    }

    if (desk) {
      items.push({
        label: '전체화면', make: () => {
          const seg = segmented(rowW, ['끔', '켬'], 0, async (i) => {
            const st = await desk.setFullScreen(i === 1);
            if (st) { seg.set(st.fullscreen ? 1 : 0); sizeSeg?.set(st.fullscreen ? -1 : sizeIndex(st)); }
          });
          Promise.resolve(desk.getWindowState?.()).then((st) => { if (st && !seg.destroyed) { seg.set(st.fullscreen ? 1 : 0); sizeSeg?.set(st.fullscreen ? -1 : sizeIndex(st)); } }).catch(() => {});
          fsSeg = seg;
          return seg;
        },
      });
      items.push({
        label: '창 크기', make: () => {
          const seg = segmented(rowW, WINDOW_SIZES.map(([w, h]) => `${w}×${h}`), -1, async (i) => {
            const st = await desk.setWindowSize(...WINDOW_SIZES[i]);
            if (st) { seg.set(sizeIndex(st)); fsSeg?.set(st.fullscreen ? 1 : 0); }
          });
          sizeSeg = seg;
          return seg;
        },
      });
    }

    items.push({
      label: '도움말', make: () => makeButton('자동 표시 다시 켜기', {
        width: rowW, height: CTRL_H + 4, size: 34, onTap: () => {
          storage.remove('spm.tutorialAuto'); storage.remove('spm.tutorialHide');
          toast(layer, '다음 판 시작 때 도움말이 다시 나와요', 1560);
        },
      }),
    });
    items.push({
      label: '기록', make: () => makeButton('기록 초기화', {
        width: rowW, height: CTRL_H + 4, size: 34, variant: 'danger', onTap: async () => {
          const ok = await confirmBox(layer, '최고 기록을 지울까요?', '업적은 그대로 남고, 되돌릴 수 없어요.', { no: '취소', yes: '기록 지우기' });
          if (!ok) return;
          storage.remove('7pm.best14');
          toast(layer, '최고 기록을 지웠어요', 1560);
        },
      }),
    });
    let fsSeg = null, sizeSeg = null; // desk 항목끼리 상태를 맞춘다
    const sizeIndex = (st) => WINDOW_SIZES.findIndex(([w, h]) => w === st.width && h === st.height);

    // 배치: 세로 1열, 가로 2열 (왼쪽: 음량·배속·화면 방향 / 오른쪽: 전체화면·창 크기·도움말·기록)
    const cols = landscape ? 2 : 1;
    const LEFT = ['효과음 음량', '기본 전투 배속', '화면 방향'];
    const colOf = (it) => (cols === 1 || LEFT.includes(it.label) ? 0 : 1);
    const slots = items.map((it) => ({ col: colOf(it), row: items.filter((o, j) => j < items.indexOf(it) && colOf(o) === colOf(it)).length }));
    const per = Math.max(...slots.map((q) => q.row)) + 1;
    const HEAD = 140, FOOT = 190;
    const panelW = landscape ? 1560 : 900;
    const panelH = HEAD + per * ROW_H + FOOT;
    const cy = STAGE.h / 2, top = cy - panelH / 2;
    const panel = makePanel(panelW, panelH);
    panel.position.set(cx, cy);
    const title = makeText('설정', { size: 60, bold: true, fill: C.wine, title: true });
    title.position.set(cx, top + 78);
    m.addChild(panel, title);

    items.forEach((it, k) => {
      const { col, row } = slots[k];
      const x = cols === 1 ? cx : cx + (col === 0 ? -1 : 1) * (rowW / 2 + 40);
      const y = top + HEAD + row * ROW_H;
      const label = makeText(it.label, { size: 32, bold: true, fill: C.wine, anchor: [0, 0.5], align: 'left' });
      label.position.set(x - rowW / 2, y + 20);
      const ctl = it.make();
      ctl.position.set(x, y + 86);
      m.addChild(label, ctl);
    });

    const ver = makeText(`7 Princess Match  v${VERSION}`, { size: 24, fill: C.ink });
    ver.alpha = 0.7;
    ver.position.set(cx, top + panelH - 34);
    const closeBtn = makeButton('닫기', { width: 320, height: 100, size: 40, onTap: close });
    closeBtn.position.set(cx, top + panelH - 108);
    const closeX = makeCloseX(close);
    closeX.position.set(cx + panelW / 2 - 78, top + 78);
    m.addChild(closeBtn, ver, closeX);
  });
}
