import { describe, expect, it } from 'vitest';

import { parseChangeRequestUrl } from '../changeRequestUrl';

describe('parseChangeRequestUrl', () => {
  it('reads a GitHub pull request URL, including a tab under it', () => {
    const expected = {
      number: 20171,
      provider: 'github',
      repoFullName: 'northcx/northcx',
      url: 'https://github.com/northcx/northcx/pull/20171',
    };
    expect(parseChangeRequestUrl('https://github.com/northcx/northcx/pull/20171')).toEqual(
      expected,
    );
    expect(
      parseChangeRequestUrl(' https://github.com/northcx/northcx/pull/20171/files?w=1#diff '),
    ).toEqual(expected);
  });

  it('rejects anything that does not name a pull request', () => {
    for (const value of [
      'not a url',
      'http://github.com/northcx/northcx/pull/1',
      'https://gitlab.com/northcx/northcx/pull/1',
      'https://github.com.evil.dev/northcx/northcx/pull/1',
      'https://github.com/northcx/northcx/issues/1',
      'https://github.com/northcx/northcx/pull/0',
      'https://github.com/northcx/northcx/pull/abc',
    ])
      expect(parseChangeRequestUrl(value)).toBeNull();
  });
});
