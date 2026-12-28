import { describe, expect, it } from 'vitest';

import { workTypeOptInHeaders } from './workTypeOptIn';

describe('workTypeOptInHeaders', () => {
  it('declares the file opt-in as a request header', () => {
    expect(workTypeOptInHeaders()).toEqual({ 'x-northcx-work-types': 'file' });
  });
});
