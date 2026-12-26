import { describe, expect, it } from 'vitest';

import { sanitizeReturnTo } from './returnTo';

describe('sanitizeReturnTo', () => {
  it('keeps only same-origin paths as return destinations', () => {
    expect(sanitizeReturnTo('/settings/connections')).toBe('/settings/connections');
    expect(sanitizeReturnTo('https://evil.example/phish')).toBeUndefined();
    expect(sanitizeReturnTo('//evil.example/phish')).toBeUndefined();
    expect(sanitizeReturnTo('/\\evil.example')).toBeUndefined();
    // URL parsing drops tabs and newlines, which would leave `//evil.example`.
    expect(sanitizeReturnTo('/\t/evil.example')).toBeUndefined();
    expect(sanitizeReturnTo('/\n/evil.example')).toBeUndefined();
    expect(sanitizeReturnTo('/settings?next=/x')).toBe('/settings?next=/x');
    expect(sanitizeReturnTo('settings')).toBeUndefined();
    expect(sanitizeReturnTo(null)).toBeUndefined();
  });
});
