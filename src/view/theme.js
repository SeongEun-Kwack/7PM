// 팔레트 · 서체 — 시험: 듀오링고풍 (ui/duo-trial 브랜치)
// 키 이름은 기존 화면 코드와 맞추려고 그대로 두고 값만 바꿨다. 채택하면 이름을 뜻에 맞게 정리한다.
// 짙은 남색 바탕 + 흰 둥근 카드 + 채도 높은 원색 + 아래 받침(lip)으로 입체감
export const C = {
  night: 0x141d33,     // 바탕 남색
  wine: 0x26365c,      // 짙은 면 (판, 패시브 상자, 패널 위 제목 글자)
  wineDeep: 0x0f172a,  // 가장 어두운 면
  gold: 0xffc61a,      // 강조 노랑
  goldLight: 0xffe07a, // 밝은 노랑 (어두운 면 위 글자)
  goldDark: 0xd99a00,  // 노랑 받침
  ivory: 0xffffff,     // 흰 글자 / 흰 카드
  cream: 0xc9d4e8,     // 보조 글자 (어두운 바탕 위)
  ink: 0x34405a,       // 흰 카드 위 본문 글자
  rose: 0xff7ab8,      // 운명의 실
  hp: 0xff4b5a,
  atk: 0xff9a1f,
  loy: 0xff6fb3,
  spd: 0x22aef5,
  heal: 0x5fd11a,
  enemy: 0xff4b5a,
};

// 듀오링고풍 면 색: [몸통, 받침]
export const DUO = {
  green: [0x5fd11a, 0x48a10f],  // 주 행동
  blue: [0x22aef5, 0x1688c4],
  red: [0xff4b5a, 0xd63443],
  yellow: [0xffc61a, 0xd99a00],
  purple: [0xc77dff, 0x9a52d6],
  surface: [0x26365c, 0x18233f], // 어두운 보조 버튼
  card: [0xffffff, 0xcdd6e6],    // 흰 카드
  bg: 0x141d33,
  bgTop: 0x1b2747,
};

// 혼합 톤 (12-22 결정): 남색 바탕 + 받침 버튼 + Jua 는 그대로, 판과 테는 매트한 나무, 놋쇠, 보석.
// 매트 규칙: 광택, 그라데이션 하이라이트, 반사 없음. 평면 2~3톤 + 그림자 1단.
export const M = {
  brass: 0xe6b24a,      // 놋쇠 평면
  brassShade: 0xb47c22, // 놋쇠 아래 그림자 1단 / 놋쇠 버튼 받침
  brassEdge: 0x7a4c14,  // 놋쇠 바깥 어두운 선
  brassText: 0x4a2a08,  // 놋쇠 위 글자
  wood: 0x9a5a2e,       // 나무 평면
  woodLight: 0xab6a3a,  // 나무 결 밝은 톤
  woodDark: 0x7d4622,   // 나무 결 어두운 톤 / 나무 그림자
  trayEnemy: 0x7a2d52,  // 적 쟁반: 자주 틴트를 입힌 나무
  trayPlayer: 0x226a6c, // 내 쟁반: 청록 틴트를 입힌 나무
  parchment: 0xf6e7c1,  // 양피지 평면
  panel: 0xfff9ec,      // 정보 패널 (흰색보다 조금 따뜻하게)
  shadow: 0x000000,     // 그림자 1단 색 (투명도 0.3)
};

export const FONT = '"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
export const TITLE_FONT = FONT; // 명조·세리프 폐기, Jua 하나로
export const ROUND_FONT = FONT; // v2 시안의 둥근 숫자/라벨 글꼴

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
  ['Jua', 'jua-400.woff', '400', 'normal'], // TTF → WOFF(zlib) 무손실 변환. 굵기는 400 하나뿐
];

export async function loadFonts() {
  await Promise.all(FONTS.map(async ([family, file, weight, style]) => {
    try {
      const f = new FontFace(family, `url(assets/fonts/${file})`, { weight, style });
      await f.load();
      document.fonts.add(f);
    } catch (e) { console.warn('font load failed', file, e); } // 실패 시 시스템 고딕으로 대체
  }));
}
