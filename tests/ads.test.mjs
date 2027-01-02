// 배너 광고: 동의 → 시작 → 표시 순서, 아동용 설정, 씬 전환, 실패 뒤 재시도 (가짜 AdMob)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAds } from '../src/core/ads.js';

console.warn = () => {};
const OK = { canRequestAds: true, isConsentFormAvailable: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };

function setup(over = {}) {
  const calls = [], args = {}, on = {};
  const log = (name, ret) => async (o) => { calls.push(name); args[name] = o; return ret; };
  const AdMob = {
    requestConsentInfo: log('consent', OK), showConsentForm: log('form', OK), initialize: log('init'), showBanner: log('show'),
    addListener: async (type, fn) => { on[type] = fn; }, ...over,
  };
  return { calls, args, on, ads: createAds(AdMob) };
}

test('웹에서는 아무 일도 하지 않는다', async () => {
  const ads = createAds(undefined);
  await ads.onScene('title'); ads.showPrivacy(); ads.watchPrivacy(() => {});
});

test('동의를 확인한 뒤 배너를 띄우고, 플레이 중에도 그대로 둔다', async () => {
  const { calls, on, ads } = setup();
  await ads.onScene('boot');
  assert.deepEqual(calls, []);
  await ads.onScene('title'); on.bannerAdLoaded();
  for (const s of ['run', 'end', 'title']) await ads.onScene(s);
  assert.deepEqual(calls, ['consent', 'init', 'show']);
});

test('모든 요청이 아동용이다', async () => {
  const { args, ads } = setup();
  await ads.onScene('title');
  assert.equal(args.consent.tagForUnderAgeOfConsent, true);
  assert.deepEqual(args.init, { tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: 'General' });
  assert.equal(args.show.npa, true);
});

test('동의하지 않으면 광고를 요청하지 않는다', async () => {
  const no = { canRequestAds: false, isConsentFormAvailable: true, privacyOptionsRequirementStatus: 'REQUIRED' };
  const { calls, ads } = setup({ requestConsentInfo: async () => no, showConsentForm: async () => no });
  let privacy;
  ads.watchPrivacy((on) => { privacy = on; });
  await ads.onScene('title');
  assert.deepEqual(calls, []);
  assert.equal(privacy, true);
});

test('실패하면 1분 뒤 플레이 중에도 다시 시도한다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { calls, on, ads } = setup();
  await ads.onScene('run');
  on.bannerAdFailedToLoad({ message: 'no fill' });
  assert.equal(calls.length, 3);
  t.mock.timers.tick(60000);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(calls.slice(3), ['show']);
});
