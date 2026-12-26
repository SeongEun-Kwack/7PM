// 플레이테스트용 하트 손실 규칙 (H안 시험, 2026-12-27). 시험이 끝나면 하나만 남기고 이 파일을 지운다.
//   half = 살아남은 적의 절반(올림) · full = 살아남은 적 전부(이전 규칙)
// 비교하려면 타이틀 로고를 연달아 5번 누르거나 주소에 ?heart=full 을 붙인다.
const KEY = '7pm.heartRule';
let rule = 'half';
try { if (localStorage.getItem(KEY) === 'full') rule = 'full'; } catch { /* 저장소 없음 */ }
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('heart');
  if (q === 'full' || q === 'half') rule = q;
}

export const heartRule = () => rule;
export function toggleHeartRule() {
  rule = rule === 'half' ? 'full' : 'half';
  try { localStorage.setItem(KEY, rule); } catch { /* 저장소 없음 */ }
  return rule;
}
