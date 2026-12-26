import { describe, expect, it } from 'vitest';

import { sanitizeExternalUrl } from '../toolResultParsing';

describe('sanitizeExternalUrl', () => {
  it('skips a whitespace-only url', () => {
    expect(sanitizeExternalUrl('   ')).toBeUndefined();
  });
});
