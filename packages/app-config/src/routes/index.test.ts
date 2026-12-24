import { describe, expect, it } from 'vitest';

import { getNavigableRoutes } from './index';

describe('getNavigableRoutes', () => {
  it('does not offer picture or video making in the command palette', () => {
    expect(getNavigableRoutes().map((route) => route.id)).toEqual([
      'community',
      'resource',
      'page',
      'memory',
    ]);
  });
});
