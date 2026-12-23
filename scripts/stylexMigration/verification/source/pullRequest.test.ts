import { describe, expect, it } from 'vitest';

import { validatePullRequest } from './pullRequest';

const response = () => ({
  base: { ref: 'canary', repo: { full_name: 'northcx/northcx' }, sha: 'a'.repeat(40) },
  head: { repo: { full_name: 'contributor/northcx' }, sha: 'b'.repeat(40) },
  number: 21447,
});

describe('PR revision identity', () => {
  it('keeps a fork head separate from the target repository', () => {
    expect(validatePullRequest(response(), 'northcx/northcx', 21447)).toMatchObject({
      baseRef: 'canary',
      headRepository: 'contributor/northcx',
    });
  });
  it('rejects an identically numbered PR from a different target repository', () => {
    expect(() => validatePullRequest(response(), 'other/northcx', 21447)).toThrow(
      'PR_REPOSITORY_IDENTITY_MISMATCH',
    );
    expect(() => validatePullRequest(response(), 'northcx/northcx', 1)).toThrow(
      'PR_REPOSITORY_IDENTITY_MISMATCH',
    );
  });
  it('rejects missing forks and malformed SHAs', () => {
    expect(() =>
      validatePullRequest(
        { ...response(), head: { repo: null, sha: 'b'.repeat(40) } },
        'northcx/northcx',
        21447,
      ),
    ).toThrow('PR_HEAD_REPOSITORY_UNAVAILABLE');
    expect(() =>
      validatePullRequest(
        { ...response(), base: { ...response().base, sha: '--help' } },
        'northcx/northcx',
        21447,
      ),
    ).toThrow();
  });
});
