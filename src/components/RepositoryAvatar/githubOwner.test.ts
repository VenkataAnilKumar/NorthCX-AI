import { describe, expect, it } from 'vitest';

import { githubOwner } from './index';

describe('githubOwner', () => {
  it('reads the owner of every form an environment names its repository in', () => {
    expect(githubOwner('https://github.com/northcx-biz/agent-mail')).toBe('northcx-biz');
    expect(githubOwner('git@github.com:northcx/northcx.git')).toBe('northcx');
    expect(githubOwner('northcx/northcx-tts')).toBe('northcx');
  });

  it('names no owner for anything else', () => {
    expect(githubOwner(undefined)).toBeUndefined();
    expect(githubOwner('https://gitlab.com/a/b')).toBeUndefined();
    expect(githubOwner('agent-mail')).toBeUndefined();
  });
});
