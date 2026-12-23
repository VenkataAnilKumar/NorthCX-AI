import { describe, expect, it } from 'vitest';

import { resolveActiveProjectRef } from './resolveActiveProjectRef';

describe('resolveActiveProjectRef', () => {
  it('reads the ref of a project page and its sub-pages', () => {
    expect(resolveActiveProjectRef('/project/northcx')).toBe('northcx');
    expect(resolveActiveProjectRef('/project/northcx/tasks')).toBe('northcx');
    expect(resolveActiveProjectRef('/project/a%20b')).toBe('a b');
  });

  it('ignores the project list and other pages', () => {
    expect(resolveActiveProjectRef('/projects')).toBeUndefined();
    expect(resolveActiveProjectRef('/agent/abc')).toBeUndefined();
    expect(resolveActiveProjectRef('/')).toBeUndefined();
  });
});
