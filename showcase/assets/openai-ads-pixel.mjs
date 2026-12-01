export const OPENAI_ADS_PIXEL_ID = '8gPJmeh13KAYhJ3Qw8Xauj';
export const OPENAI_ADS_PIXEL_URL = 'https://bzrcdn.openai.com/sdk/oaiq.min.js';

export function createOpenAIAdsConsent(scope, loadTag) {
  let consent = false;
  let initialized = false;

  return preferences => {
    const allowed = preferences.marketing === true;
    if (consent === allowed) return;
    consent = allowed;
    if (initialized) {
      scope.oaiq('consent', allowed);
      return;
    }

    const needsSdk = typeof scope.oaiq !== 'function';
    if (needsSdk) {
      const queue = function () { queue.q.push(arguments); };
      queue.q = [];
      scope.oaiq = queue;
    }
    scope.oaiq('consent', true);
    scope.oaiq('init', { pixelId: OPENAI_ADS_PIXEL_ID, debug: true });
    initialized = true;
    if (needsSdk) loadTag(OPENAI_ADS_PIXEL_URL);
  };
}
