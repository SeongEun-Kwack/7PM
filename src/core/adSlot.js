// 상단 배너 광고 자리. 광고는 캔버스 안에 그릴 수 없어서 게임 위에 따로 둔 칸(#ad-top)에 넣는다.
// 칸이 켜지면 게임 화면(#app)이 그만큼 아래에서 시작하고, view/layout.js 가 남은 높이로 다시 배치한다.
//   광고 SDK 연결: adSlot.el 안에 배너를 넣는다. 앱(AdMob 등)은 같은 높이의 네이티브 배너를 이 자리에 겹친다.
//   광고가 없을 때(제거 구매, 로드 실패): adSlot.hide()
const ON = true;                   // false 면 자리도 만들지 않는다
/** 배너 높이(CSS px): 폰 320×50, 큰 화면(가로 728 이상) 728×90 */
export const bannerSize = (w) => (w >= 728 ? [728, 90] : [320, 50]);

let shown = ON;
export const adSlot = {
  get el() { return document.getElementById('ad-top'); },
  /** 화면 크기에 맞는 칸 높이를 CSS 변수로 넘긴다 */
  fit() {
    const w = window.innerWidth, [bw, bh] = bannerSize(w);
    const on = shown && window.innerHeight >= w; // 가로 화면은 지원하지 않는다
    document.documentElement.style.setProperty('--ad-h', on ? `${bh}px` : '0px');
    document.documentElement.style.setProperty('--ad-gap', on ? '4px' : '0px'); // 게임 버튼과 광고를 띄운다 (잘못 누름 방지)
    this.el.hidden = !on;
    this.el.querySelector('[data-placeholder]')?.style.setProperty('width', `${bw}px`); // 광고가 없을 때 보이는 문양 (index.html)
  },
  /** 광고가 없을 때 보이는 문양을 선택한 공주의 것으로 바꾼다 */
  mark({ emblem, color }) {
    const box = this.el.querySelector('[data-placeholder]');
    if (!box) return;
    box.style.color = `#${color.toString(16).padStart(6, '0')}`;
    for (const n of box.querySelectorAll('[data-emblem]')) n.classList.toggle('on', n.dataset.emblem === emblem);
  },
  show() { shown = true; this.fit(); },
  hide() { shown = false; this.fit(); },
};
