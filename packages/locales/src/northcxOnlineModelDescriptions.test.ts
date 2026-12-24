import { describe, expect, it } from 'vitest';

import models from './default/models';
import { northcxHubOnlineModelDescriptions } from './northcxOnlineModelDescriptions';

const descriptions = models as Record<string, string>;

const addedDescriptionKeys = [
  'northcx.deepseek-v4-flash-vision-exp.description',
  'northcx.gemini-3.1-flash-image.description',
  'northcx.gemini-3.1-flash-image:image.description',
  'northcx.gemini-3.7-flash.description',
  'northcx.glm-5.3-flash.description',
  'northcx.qwen3.8-max.description',
  'northcx.grok-4.6.description',
  'northcx.grok-4.7.description',
  'northcx.mimo-v2.6-flash.description',
  'northcx.mimo-v2.6-pro-ultraspeed.description',
  'northcx.mimo-v2.6-pro.description',
] as const;

describe('NorthCX online model descriptions', () => {
  it.each(addedDescriptionKeys)('ships the text of %s', (key) => {
    expect(descriptions[key]).toBe(northcxHubOnlineModelDescriptions[key]);
  });

  it.each([
    ['gemini-3.1-flash-image.description', 'gemini-3.1-flash-image-preview.description'],
    [
      'gemini-3.1-flash-image:image.description',
      'gemini-3.1-flash-image-preview:image.description',
    ],
  ])('ships the stable Google text for %s', (stableKey, previewKey) => {
    expect(descriptions[stableKey]).toBe(descriptions[previewKey]);
  });
});
