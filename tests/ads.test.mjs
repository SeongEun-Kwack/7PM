// 배너 광고: 동의 → 시작 → 표시 순서, 씬 전환, 실패해도 게임이 멈추지 않는지 (가짜 AdMob)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAds } from '../src/core/ads.js';

console.warn = () => {};
const OK = { canRequestAds: true, isConsentFormAvailable: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };

function setup(over = {}) {
  const calls = [], on = {}, insets = [];
  const log = (name, ret) => async () => { calls.push(name); return ret; };
  const AdMob = {
    requestConsentInfo: log('consent', OK), showConsentForm: log('form', OK), initialize: log('init'),
    showBanner: log('show'), hideBanner: log('hide'), resumeBanner: log('resume'), showPrivacyOptionsForm: log('privacy'),
    addListener: async (type, fn) => { on[type] = fn; }, ...over,
  };
  return { calls, on, insets, ads: createAds(AdMob, { onInset: (px) => insets.push(px) }) };
}

test('웹에서는 아무 일도 하지 않는다', async () => {
  const ads = createAds(undefined);
  ads.onScene('title'); ads.showPrivacy(); ads.watchPrivacy(() => {});
  await ads.idle();
});

test('동의를 확인한 뒤 배너를 띄우고, 런에서는 숨긴다', async () => {
  const { calls, on, insets, ads } = setup();
  ads.onScene('boot'); await ads.idle();
  assert.deepEqual(calls, []);
  ads.onScene('title'); await ads.idle();
  assert.deepEqual(calls, ['consent', 'init', 'show']);
  on.bannerAdSizeChanged({ height: 60 }); on.bannerAdLoaded(); await ads.idle();
  assert.equal(insets.at(-1), 60);
  ads.onScene('run'); await ads.idle();
  assert.equal(insets.at(-1), 0);
  ads.onScene('end'); await ads.idle();
  assert.deepEqual(calls.slice(3), ['hide', 'resume']);
});

test('불러오는 사이 런이 시작되면 뜨자마자 숨긴다', async () => {
  const { calls, on, insets, ads } = setup();
  ads.onScene('title'); await ads.idle();
  ads.onScene('run'); await ads.idle();
  on.bannerAdSizeChanged({ height: 60 }); on.bannerAdLoaded(); await ads.idle();
  assert.equal(calls.at(-1), 'hide');
  assert.equal(insets.at(-1), 0);
});

test('동의하지 않으면 광고를 요청하지 않는다', async () => {
  const no = { canRequestAds: false, isConsentFormAvailable: true, privacyOptionsRequirementStatus: 'REQUIRED' };
  const { calls, ads } = setup({ requestConsentInfo: async () => no, showConsentForm: async () => no });
  let privacy;
  ads.watchPrivacy((on) => { privacy = on; });
  ads.onScene('title'); await ads.idle();
  assert.deepEqual(calls, []);
  assert.equal(privacy, true);
});

test('오프라인으로 실패하면 다음 씬에서 다시 시도한다', async () => {
  let n = 0;
  const { calls, ads } = setup({ requestConsentInfo: async () => { if (n++ === 0) throw new Error('offline'); return OK; } });
  ads.onScene('title'); await ads.idle();
  assert.deepEqual(calls, []);
  ads.onScene('end'); await ads.idle();
  assert.deepEqual(calls, ['init', 'show']);
});
