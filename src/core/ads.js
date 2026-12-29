// AdMob 배너. 앱(Capacitor)에서만 동작하고 웹에서는 아무 일도 하지 않는다.
// 네이티브 배너를 상단 광고 칸(adSlot, #ad-top) 위에 겹친다. 광고가 없거나 실패하면 칸의 문양이 그대로 보인다.
// 안전 영역(노치)만큼 내리는 일은 플러그인이 한다. 부트 뒤로는 플레이 중을 포함해 모든 화면에서 계속 보인다.

/** 배너 광고 단위 ID. 디버그 빌드는 플러그인이 테스트 광고로 바꾼다. 앱 ID 는 android/app/src/main/res/values/strings.xml */
export const BANNER_ID = 'ca-app-pub-2114928334330014/5477665607';
/**
 * 대상 연령이 7세 이상이라 이용자 모두를 아동으로 취급한다 (Google Play 가족 정책).
 * 전체 이용가 광고만, 맞춤 광고 없이. 이 값을 풀면 나이를 묻는 화면이 필요하다
 */
export const CHILD_SAFE = { tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: 'General' };
const RETRY_MS = 60000; // 실패(오프라인, 광고 없음) 뒤 다시 시도하는 간격

/**
 * @param {object} [AdMob] 네이티브 플러그인. 없으면(웹) 전부 빈 동작
 * @param {{testing?:boolean, size?:()=>string}} [o] size: 광고 칸과 같은 크기의 배너 종류 (BANNER 320×50, LEADERBOARD 728×90)
 */
export function createAds(AdMob, { testing = false, size = () => 'BANNER' } = {}) {
  let state = 'off'; // off → busy(요청 중) → on
  let ready = false, listening = false, timer = 0;
  let onPrivacy = null, privacy = false;

  function failed(e) {
    console.warn('[ads]', e?.message ?? e);
    state = 'off';
    clearTimeout(timer);
    timer = setTimeout(show, RETRY_MS);
  }

  /** 동의(UMP) → SDK 시작. 광고를 요청해도 되면 true */
  async function prepare() {
    if (ready) return true;
    let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: CHILD_SAFE.tagForUnderAgeOfConsent });
    if (!info.canRequestAds && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
    privacy = info.privacyOptionsRequirementStatus === 'REQUIRED';
    onPrivacy?.(privacy);
    if (!info.canRequestAds) return false;
    if (!listening) {
      await AdMob.addListener('bannerAdLoaded', () => { state = 'on'; });
      await AdMob.addListener('bannerAdFailedToLoad', failed);
      listening = true;
    }
    await AdMob.initialize(CHILD_SAFE);
    return (ready = true);
  }

  async function show() {
    if (!AdMob || state !== 'off') return;
    state = 'busy';
    clearTimeout(timer);
    try {
      if (!(await prepare())) { state = 'off'; return; }
      await AdMob.showBanner({ adId: BANNER_ID, adSize: size(), position: 'TOP_CENTER', margin: 0, npa: true, isTesting: testing });
    } catch (e) { failed(e); }
  }

  return {
    /** 씬이 바뀔 때마다 부른다. 이미 떠 있으면 그대로 둔다 */
    onScene: (name) => (name === 'boot' ? undefined : show()),
    /** 개인정보 선택을 다시 열 버튼이 필요한지 알린다 */
    watchPrivacy(fn) { onPrivacy = fn; fn?.(privacy); },
    showPrivacy() { AdMob?.showPrivacyOptionsForm().catch((e) => console.warn('[ads]', e?.message ?? e)); },
  };
}
