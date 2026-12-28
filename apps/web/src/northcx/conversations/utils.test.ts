import { describe, expect, it } from 'vitest';

import { filterFrom } from './utils';

describe('filterFrom', () => {
  const from = (query: string) => filterFrom(new URLSearchParams(query));

  it('reads every filter from the address', () => {
    expect(from('q=+late+order+&agent=support&days=90&tag=vip&outcome=agent')).toEqual({
      agentId: 'support',
      days: 90,
      handedOff: false,
      q: 'late order',
      status: 'completed',
      tag: 'vip',
    });
  });

  it.each(['', 'days=0', 'days=9999', 'days=x', 'outcome=toString', 'outcome=nonsense'])(
    'falls back to every conversation of the last 30 days for "%s"',
    (query) => {
      expect(from(query)).toEqual({ days: 30 });
    },
  );
});
