import { describe, expect, it } from 'vitest';

import { isGitHubUrl } from './isGitHubUrl';

describe('isGitHubUrl', () => {
  it.each([
    'https://github.com/northcx/northcx',
    'https://www.github.com/northcx/northcx',
    'https://gist.github.com/example',
  ])('accepts GitHub hosts: %s', (url) => {
    expect(isGitHubUrl(url)).toBe(true);
  });

  it.each([
    'https://evilgithub.com/northcx/northcx',
    'https://github.com.evil.example/northcx/northcx',
    'https://github.com@evil.example/northcx/northcx',
  ])('rejects hosts that only contain github.com: %s', (url) => {
    expect(isGitHubUrl(url)).toBe(false);
  });

  it.each([undefined, '', 'not-a-url'])('rejects invalid URLs: %s', (url) => {
    expect(isGitHubUrl(url)).toBe(false);
  });
});
