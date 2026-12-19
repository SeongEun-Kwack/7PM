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
export const ROUND_FONT = '"Jua", "Gowun Batang", sans-serif'; // v2 시안의 둥근 숫자/라벨 글꼴

// v2 팔레트 (원본: design/generator/ac.py, ui.py). 화면별 교체는 작업 4~7에서 한다.
export const V2 = {
  woodBase: 0x9a5a2e,     // 나무 바탕 (A_bg 기본색)
  woodDark: 0x2c120a,     // 나무 널 사이 어두운 홈
  woodMid: 0xb8703a,      // 보드 프레임 나무 중간 톤
  woodLight: 0xe9a869,    // 나무 널 하이라이트 [제안: ui.py 널 선 색]
  brass: 0xf4c95a,        // 놋쇠 테두리
  brassOuter: 0x5a3508,   // 놋쇠 바깥 갈색 외곽
  brassLight: 0xffe9a3,   // 놋쇠 윗면 밝은 색 (g 그라데이션 시작)
  brassMid: 0xe0a93a,     // 놋쇠 중간 (g 그라데이션 중간)
  brassDark: 0x9a6317,    // 놋쇠 아래 어두운 색 (g 그라데이션 끝)
  inkBrown: 0x4a1b05,     // 짙은 갈색 글자 / 레벨 띠 바탕
  numOutline: 0x2a0c14,   // 숫자 외곽선
  enemyBoard: 0x7a2346,   // 적 보드 바탕(자주) [ui.py 펠트 색]
  enemyCell: 0x4e1230,    // 적 보드 빈칸
  myBoard: 0x1f6a70,      // 내 보드 바탕(청록)
  myCell: 0x0f444a,       // 내 보드 빈칸
  gemAtk: 0xf09a1a,       // 공격 주황 마름모
  gemHp: 0xe5263f,        // 체력 빨강 하트
  gemLoy: 0xe64a9b,       // 충성도 분홍 육각
  gemSpd: 0x2e8be6,       // 속도 파랑 원
  gemAtkDark: 0x9b4f06,   // 공격 보석 어두운 면
  gemHpDark: 0x8f0f25,    // 체력 보석 어두운 면
  gemLoyDark: 0x8c1c58,   // 충성도 보석 어두운 면
  gemSpdDark: 0x114a8c,   // 속도 보석 어두운 면
  canPlace: 0x9cff6e,     // 놓을 수 있는 칸 초록
  discardTop: 0xe88a3a,   // 버리기 버튼 그라데이션 위
  discardBottom: 0xb4541a, // 버리기 버튼 그라데이션 아래
  discardEdge: 0x6b2c0a,  // 버리기 버튼 아랫 두께선
  levelBand: 0x4a1b05,    // 레벨 띠 바탕
  star: 0xffe27a,         // 별/레벨 글자 노랑
  kw: {                   // 키워드 배지 색 (키는 src/data/keywords.js와 동일)
    guard: 0x2f6fd0,      // 수호 파랑
    shield: 0x2aa3d8,     // 보호막 하늘
    faith: 0xd9a015,      // 신앙 황금
    heal: 0x2fa65a,       // 치유 초록
    healAura: 0x2fa65a,   // 치유탑 초록 (ac.py의 healtower)
    ranged: 0xc9681a,     // 원거리 주황
    duel: 0xc9681a,       // 결투 주황
    valor: 0xd13a3a,      // 기백 빨강
    haste: 0x12a08c,      // 신속 청록
    free: 0x12a08c,       // 자유 청록
    turret: 0x6b5a4e,     // 포탑 회갈색
    seduce: 0xe0468f,     // 유혹 분홍
    steal: 0xb5308f,      // 영구 포섭 자홍
    curse: 0x6c3aa8,      // 저주 보라
    sacrifice: 0xa3252f,  // 희생 진홍
    mercenary: 0xa8750a,  // 용병 황갈
  },
};

// 게임 폰트 (assets/fonts). Pixi 텍스트 생성 전에 loadFonts() 로 로드한다.
const FONTS = [
  ['Gowun Batang', 'gowun-batang-400.woff2', '400', 'normal'],
  ['Gowun Batang', 'gowun-batang-700.woff2', '700', 'normal'],
  ['Jua', 'jua-400.woff', '400', 'normal'], // TTF → WOFF(zlib) 무손실 변환. brotli가 생기면 woff2로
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
