import { describe, expect, it } from 'vitest';

import { LONG_MESSAGE_THRESHOLD, shouldPreviewLongMessage } from './longMessage';

describe('shouldPreviewLongMessage', () => {
  it('previews an ordinary message past the threshold', () => {
    expect(shouldPreviewLongMessage('x'.repeat(LONG_MESSAGE_THRESHOLD + 1))).toBe(true);
    expect(shouldPreviewLongMessage('x'.repeat(LONG_MESSAGE_THRESHOLD))).toBe(false);
  });
});
