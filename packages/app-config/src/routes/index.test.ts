import { describe, expect, it } from 'vitest';

import { getNavigableRoutes } from './index';

describe('getNavigableRoutes', () => {
  it('offers Files, Docs and Memory in the command palette, and nothing NorthCX does not have', () => {
    expect(getNavigableRoutes().map((route) => route.id)).toEqual(['resource', 'page', 'memory']);
  });
});
