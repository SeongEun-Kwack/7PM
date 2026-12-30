// 7공주 + 최종 보스 데이터.
// color = 파스텔 강조색, deep = 같은 계열의 진한 색(리본 글자/테두리), emblem = DummyArt 문양 키
// passive = 공주 고유 능력 (logic/stats.js, logic/run.js 가 해석)
//   goldPerDay / drawPerDay / loyPct / hpPct / atkPct / speedAdd / roundHealPct / grant{키워드:값}

export const PRINCESSES = [
  { id: 'wealth', nameKo: '아우렐리아', title: '부의 공주', theme: '부', color: 0xf2d27a, deep: 0x8a6414, emblem: 'coin',
    blurb: '금화의 무게가 곧 충성의 무게.', passive: { goldPerDay: 2 }, passiveText: '매일 골드 +2' },
  { id: 'honor', nameKo: '발레리아', title: '명예의 공주', theme: '명예', color: 0xeba2a8, deep: 0x8e2a36, emblem: 'shield',
    blurb: '맹세는 시곗바늘보다 곧다.', passive: { loyPct: 100 }, passiveText: '모든 아군 충성도 ×2' },
  { id: 'beauty', nameKo: '로잘린', title: '아름다움의 공주', theme: '아름다움', color: 0xf6b8d4, deep: 0xa83a72, emblem: 'heart',
    blurb: '눈길 한 번에 운명이 바뀐다.', passive: { grant: { seduce: 1 } }, passiveText: '모든 아군 유혹 1' },
  { id: 'holiness', nameKo: '셀레스트', title: '성스러움의 공주', theme: '성스러움', color: 0xc6def3, deep: 0x2f5f8f, emblem: 'halo',
    blurb: '종소리가 울리면 상처가 아문다.', passive: { roundHealPct: 12 }, passiveText: '매 라운드: 아군 전원 체력 12% 회복' },
  { id: 'wisdom', nameKo: '미네르바', title: '현명함의 공주', theme: '현명함', color: 0xbcc2f2, deep: 0x3a3f9a, emblem: 'eye',
    blurb: '먼저 읽은 자가 시간을 쥔다.', passive: { spellGold: 2 }, passiveText: '주문 사용 시 골드 +2' },
  { id: 'wickedness', nameKo: '모르가나', title: '사악함의 공주', theme: '사악함', color: 0xcfa8e6, deep: 0x5e2a82, emblem: 'skull',
    blurb: '배신은 가장 빠른 초침이다.', passive: { grant: { curse: 1 }, atkPct: 20 }, passiveText: '모든 아군 공격 +20%, 저주 1' },
  { id: 'freedom', nameKo: '리베르타', title: '자유의 공주', theme: '자유(임시)', color: 0xa9e2c8, deep: 0x23745a, emblem: 'wing',
    blurb: '태엽을 끊고 바람을 탄다.', passive: { speedAdd: 1 }, passiveText: '모든 아군 속도 +1' },
];

// 최종일(14일차) 대관식 무도회 보스 (카드 풀 = 플레이어를 제외한 모든 공주)
export const BOSS = {
  id: 'midnight', nameKo: '자정의 여왕', title: '대관식 무도회', theme: '자정', color: 0x9aa6d8, deep: 0x1b1f4a, emblem: 'clock',
  blurb: '열두 번째 종이 울리면 왕관의 주인이 정해진다.', passive: { hpPct: 25 }, passiveText: '자정의 군세 체력 +25%',
};

// 집권 모드(대관식 뒤 계속)에서 플레이어는 공주가 아니라 여왕이다: '부의 공주' → '부의 여왕'
export const reignTitle = (p, reigning) => (reigning ? p.title.replace(/공주$/, '여왕') : p.title);

export const PRINCESS_BY_ID = Object.fromEntries([...PRINCESSES, BOSS].map((p) => [p.id, p]));
