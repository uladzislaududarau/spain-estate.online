import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIAdsConsent, OPENAI_ADS_PIXEL_ID, OPENAI_ADS_PIXEL_URL } from '../showcase/assets/openai-ads-pixel.mjs';

test('ChatGPT Ads makes no calls until marketing consent and loads the SDK once', () => {
  const scope = {};
  const requests = [];
  const apply = createOpenAIAdsConsent(scope, url => requests.push(url));

  apply({ analytics: true, marketing: false });
  assert.equal(scope.oaiq, undefined);
  assert.deepEqual(requests, []);

  apply({ marketing: true });
  apply({ analytics: true, marketing: true });
  assert.deepEqual(requests, [OPENAI_ADS_PIXEL_URL]);
  assert.deepEqual(scope.oaiq.q.map(args => [...args]), [
    ['consent', true],
    ['init', { pixelId: OPENAI_ADS_PIXEL_ID, debug: true }]
  ]);
});

test('ChatGPT Ads sends withdrawal and can grant again without initializing a second time', () => {
  const calls = [];
  const scope = { oaiq: (...args) => calls.push(args) };
  const apply = createOpenAIAdsConsent(scope, () => assert.fail('SDK already available'));

  apply({ marketing: true });
  apply({ marketing: false });
  apply({ marketing: false });
  apply({ marketing: true });
  assert.deepEqual(calls, [
    ['consent', true],
    ['init', { pixelId: OPENAI_ADS_PIXEL_ID, debug: true }],
    ['consent', false],
    ['consent', true]
  ]);
});
