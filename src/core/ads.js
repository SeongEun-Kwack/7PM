// AdMob 배너. 앱(Capacitor)에서만 동작하고 웹에서는 아무 일도 하지 않는다.
// 네이티브 배너를 상단 광고 칸(adSlot, #ad-top) 위에 겹친다. 광고가 없거나 실패하면 칸의 문양이 그대로 보인다.
// 안전 영역(노치)만큼 내리는 일은 플러그인이 한다.

/** 배너 광고 단위 ID. 지금은 구글 공식 테스트 ID. 앱 ID 는 android/app/src/main/res/values/strings.xml */
export const BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
/** 배너를 띄울 씬. 플레이 중('run')에도 낼지는 열린 결정 [제안: 제외] */
export const AD_SCENES = ['title', 'end'];

/**
 * @param {object} [AdMob] 네이티브 플러그인. 없으면(웹) 전부 빈 동작
 * @param {{testing?:boolean, size?:()=>string}} [o] size: 광고 칸과 같은 크기의 배너 종류 (BANNER 320×50, LEADERBOARD 728×90)
 */
export function createAds(AdMob, { testing = false, size = () => 'BANNER' } = {}) {
  let ready = false, listening = false, loaded = false, visible = false, want = false;
  let onPrivacy = null, privacy = false;
  let queue = Promise.resolve(); // 네이티브 호출이 겹치지 않게 차례로

  const run = (job) => (queue = queue.then(job).catch((e) => console.warn('[ads]', e?.message ?? e)));

  /** 동의(UMP) → SDK 시작. 오프라인 등으로 실패하면 다음 씬 전환 때 다시 시도 */
  async function prepare() {
    if (ready) return true;
    let info = await AdMob.requestConsentInfo({});
    if (!info.canRequestAds && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
    privacy = info.privacyOptionsRequirementStatus === 'REQUIRED';
    onPrivacy?.(privacy);
    if (!info.canRequestAds) return false;
    if (!listening) {
      await AdMob.addListener('bannerAdLoaded', () => { loaded = visible = true; run(sync); });
      await AdMob.addListener('bannerAdFailedToLoad', () => { loaded = visible = false; });
      listening = true;
    }
    await AdMob.initialize({});
    return (ready = true);
  }

  async function sync() {
    if (want && !loaded) {
      if (!(await prepare()) || !want) return;
      await AdMob.showBanner({ adId: BANNER_ID, adSize: size(), position: 'TOP_CENTER', margin: 0, isTesting: testing });
    } else if (want !== visible && loaded) {
      visible = want;
      await (want ? AdMob.resumeBanner() : AdMob.hideBanner());
    }
  }

  return {
    /** 씬이 바뀔 때마다 부른다 */
    onScene(name) {
      if (!AdMob) return;
      want = AD_SCENES.includes(name);
      run(sync);
    },
    /** 개인정보 선택을 다시 열 버튼이 필요한 지역(유럽 등)인지 알린다 */
    watchPrivacy(fn) { onPrivacy = fn; fn?.(privacy); },
    showPrivacy() { if (AdMob) run(() => AdMob.showPrivacyOptionsForm()); },
    /** 테스트용: 밀린 호출이 끝날 때까지 기다린다 */
    idle: () => queue,
  };
}
