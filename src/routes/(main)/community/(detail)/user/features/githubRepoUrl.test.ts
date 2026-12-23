import { describe, expect, it } from 'vitest';

import { isGithubRepoUrl } from './githubRepoUrl';

describe('isGithubRepoUrl', () => {
  it('accepts a repo URL padded with whitespace', () => {
    expect(isGithubRepoUrl(' https://github.com/northcx/northcx\n')).toBe(true);
  });

  it('rejects non-GitHub URLs', () => {
    expect(isGithubRepoUrl('https://gitlab.com/northcx/northcx')).toBe(false);
  });
});
