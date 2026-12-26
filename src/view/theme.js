// 팔레트, 서체. 색 이름 일부(wine 등)는 예전 화면에서 온 것이라 실제 색과 다르다. 옆 주석을 본다.
// 짙은 남색 바탕 + 흰 둥근 카드 + 채도 높은 원색 + 아래 받침(lip)으로 입체감
export const C = {
  wine: 0x26365c,      // 짙은 면 (판, 패시브 상자, 패널 위 제목 글자)
  gold: 0xffc61a,      // 강조 노랑
  goldLight: 0xffe07a, // 밝은 노랑 (어두운 면 위 글자)
  goldDark: 0xd99a00,  // 노랑 받침
  ivory: 0xffffff,     // 흰 글자 / 흰 카드
  cream: 0xc9d4e8,     // 보조 글자 (어두운 바탕 위)
  ink: 0x34405a,       // 흰 카드 위 본문 글자
  rose: 0xff7ab8,      // 운명의 실
  hp: 0xff4b5a,
  loy: 0xff6fb3,
  heal: 0x5fd11a,
  enemy: 0xff4b5a,
};

// 듀오링고풍 면 색: [몸통, 받침]
export const DUO = {
  green: [0x5fd11a, 0x48a10f],  // 주 행동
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
export const ROUND_FONT = FONT; // v2 시안의 둥근 숫자/라벨 글꼴

// 카드 세부 색 (v2 시안에서 쓰는 것만. 시안 전체 팔레트는 design/generator/ac.py, ui.py)
export const V2 = {
  inkBrown: 0x4a1b05,     // 짙은 갈색 글자 / 레벨 띠 바탕
  numOutline: 0x2a0c14,   // 숫자 외곽선
  gemAtk: 0xf09a1a,       // 공격 주황 마름모
  gemHp: 0xe5263f,        // 체력 빨강 하트
  gemLoy: 0xe64a9b,       // 충성도 분홍 육각
  gemSpd: 0x2e8be6,       // 속도 파랑 원
  discardBottom: 0xb4541a, // 버리기 버튼 그라데이션 아래
  levelBand: 0x4a1b05,    // 레벨 띠 바탕
  star: 0xffe27a,         // 별/레벨 글자 노랑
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
