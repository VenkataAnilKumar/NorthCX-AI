import { describe, expect, it } from 'vitest';

import { interventionTabLabelKey, numberDuplicateLabels } from './tabLabel';

describe('interventionTabLabelKey', () => {
  it('names builtin calls by their localized action, not the raw API name', () => {
    expect(
      interventionTabLabelKey({ apiName: 'createWebhook', identifier: 'northcx-webhook' }),
    ).toBe('builtins.northcx-webhook.apiName.createWebhook');
    expect(
      interventionTabLabelKey({ apiName: 'deleteWebhook', identifier: 'northcx-webhook' }),
    ).toBe('builtins.northcx-webhook.apiName.deleteWebhook');
  });

  it('keeps the API name for tools that are not builtin', () => {
    expect(interventionTabLabelKey({ apiName: 'fetchThing', identifier: 'some-mcp' })).toBe(
      undefined,
    );
  });
});

describe('numberDuplicateLabels', () => {
  it('numbers labels that repeat so their tabs can be told apart', () => {
    expect(numberDuplicateLabels(['Create webhook', 'Create webhook', 'Delete webhook'])).toEqual([
      'Create webhook 1',
      'Create webhook 2',
      'Delete webhook',
    ]);
  });

  it('leaves unique labels untouched', () => {
    expect(numberDuplicateLabels(['Search', 'Delete webhook'])).toEqual([
      'Search',
      'Delete webhook',
    ]);
  });
});
