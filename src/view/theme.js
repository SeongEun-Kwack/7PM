// 팔레트 · 서체 (공주 · 운명 · 시계 · 바로크/로코코)
export const C = {
  night: 0x1a0d24,     // 한밤 자주
  wine: 0x4a1830,      // 와인
  wineDeep: 0x2a0e1c,
  gold: 0xc9a24a,      // 앤틱 골드
  goldLight: 0xf3dc9a,
  goldDark: 0x7a5a1e,
  ivory: 0xfbf3e0,
  cream: 0xf1e3c2,
  ink: 0x3b2412,       // 짙은 갈색 글자
  rose: 0xf08cb4,      // 운명의 실
  hp: 0xc8384f,
  atk: 0xd99a32,
  loy: 0xd86a9e,
  spd: 0x4f86b8,
  heal: 0x7fe0a0,
  enemy: 0xb0304a,
};

export const FONT = '"Gowun Batang", "Noto Serif KR", "AppleMyungjo", serif';
export const TITLE_FONT = '"Cormorant Garamond", "Gowun Batang", serif';

// 게임 폰트 (assets/fonts). Pixi 텍스트 생성 전에 loadFonts() 로 로드한다.
const FONTS = [
  ['Gowun Batang', 'gowun-batang-400.woff2', '400', 'normal'],
  ['Gowun Batang', 'gowun-batang-700.woff2', '700', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond-600.woff2', '600', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond-700.woff2', '700', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond-700-italic.woff2', '700', 'italic'],
];

export async function loadFonts() {
  await Promise.all(FONTS.map(async ([family, file, weight, style]) => {
    try {
      const f = new FontFace(family, `url(assets/fonts/${file})`, { weight, style });
      await f.load();
      document.fonts.add(f);
    } catch (e) { console.warn('font load failed', file, e); } // 실패 시 시스템 세리프로 대체
  }));
}
