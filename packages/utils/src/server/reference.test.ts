// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { currentReference, referenceFor, runWithReference } from './reference';

const given = (value: string) => referenceFor(new Headers({ 'x-request-id': value }));

describe('reference', () => {
  it('takes over the number of a proxy in front of the app', () => {
    expect(given('3f9a1c2b4d5e')).toBe('3f9a1c2b4d5e');
  });

  it('makes a new one for each request without one', () => {
    const made = [referenceFor(new Headers()), referenceFor(new Headers())];
    expect(new Set(made).size).toBe(2);
    for (const reference of made) expect(reference).toMatch(/^[\da-f]{12}$/);
  });

  it.each(['short', 'x'.repeat(65), '3f9a1c2b ERROR forged', '<b>3f9a1c2b</b>'])(
    'does not take over what could disguise a log line: %s',
    (value) => {
      expect(given(value)).toMatch(/^[\da-f]{12}$/);
    },
  );

  it('keeps the numbers of requests at the same time apart', async () => {
    const answer = (reference: string) =>
      runWithReference(reference, async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return currentReference();
      });
    await expect(Promise.all([answer('one'), answer('two')])).resolves.toEqual(['one', 'two']);
    expect(currentReference()).toBeUndefined();
  });
});
