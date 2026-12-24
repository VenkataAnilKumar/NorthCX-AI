import { describe, expect, it } from 'vitest';

import oauth from './oauth';
import project from './project';
import verify from './verify';

const FEATURE_KEY =
  /^(review\.sites\.|consent\.acceptanceReview\.|consent\.scope\.acceptance-review|acceptance\.preview\.review)/;

const offending = (resources: Record<string, unknown>) =>
  Object.entries(resources).filter(
    ([key, value]) => FEATURE_KEY.test(key) && typeof value === 'string' && /\breview/i.test(value),
  );

describe('acceptance copy', () => {
  it.each([
    ['project', project],
    ['oauth', oauth],
    ['verify', verify],
  ])('calls site and toolbar access acceptance, never review (%s)', (_, resources) => {
    expect(offending(resources as Record<string, unknown>)).toEqual([]);
  });
});
