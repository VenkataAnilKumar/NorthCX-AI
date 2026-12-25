import { WebhookIdentifier } from '@northcx/builtin-tool-webhook';
import { describe, expect, it } from 'vitest';

import { getFeatureDisabledToolIds, isToolEnabledByFeatureFlags } from './featureGates';

describe('feature-gated builtin tools', () => {
  it('only gates tools that declare a flag', () => {
    expect(isToolEnabledByFeatureFlags(WebhookIdentifier, {})).toBe(false);
    expect(isToolEnabledByFeatureFlags('northcx-web-browsing', {})).toBe(true);
  });

  it('drops the webhook tool unless the webhook flag is on', () => {
    expect(getFeatureDisabledToolIds(undefined)).toContain(WebhookIdentifier);
    expect(getFeatureDisabledToolIds({ enableWebhook: false })).toContain(WebhookIdentifier);
    expect(getFeatureDisabledToolIds({ enableWebhook: true })).not.toContain(WebhookIdentifier);
    expect(isToolEnabledByFeatureFlags(WebhookIdentifier, { enableMcpApps: true })).toBe(false);
    expect(isToolEnabledByFeatureFlags(WebhookIdentifier, { enableWebhook: true })).toBe(true);
  });
});
