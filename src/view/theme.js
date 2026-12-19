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
  // 밝은 양피지 배경 위 글자용 (메달 색을 어둡게)
  loyInk: 0xa8326e,
  atkInk: 0x9a5f0a,
  spdInk: 0x2f5f8c,
  hpInk: 0xa82238,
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

// 타입 스케일 (스테이지 단위, [세로, 가로]). 세로 스테이지 1080 ≈ 폰 360dp 이므로 세로 최소는 caption 28.
// 사용: pick(...TYPE.body). micro 는 가로 전용 보조 정보 (세로에서는 쓰지 않는다)
export const TYPE = {
  display: [64, 64], // 결과 배너, 로고 서브
  h1: [46, 44],      // 모달 리본 제목
  h2: [36, 34],      // 섹션, 공주 이름
  body: [32, 28],    // 설명, 상태판
  caption: [28, 24], // 힌트, 보조 수치
  micro: [24, 21],   // 가로 전용 보조 정보
};

// 카드 내부 글자 크기 (카드 로컬 단위, 카드 200x272 기준. 화면 크기는 카드 배율을 곱한 값)
//   compact: 보드, 손패처럼 작게 그려질 때. full: 확대, 보상, 상점처럼 크게 그려질 때
export const CARD_TYPE = {
  name: 24,        // 작은 카드 이름 (bold, fitText)
  nameFull: 22,    // 큰 카드 이름
  rules: 16,       // 큰 카드 룰 문장
  rulesCompact: 19, // 작은 카드 중 스탯 없는 카드(주문, 오라 건물)의 룰 문장
  tag: 15,         // 타입 칩 (건물, 주문)
  chip: 21,        // 키워드 칩 글자
  statBig: 26,     // 공격, 체력 메달
  statSmall: 19,   // 충성도, 속도 메달
};
