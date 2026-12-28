import { describe, expect, it } from 'vitest';

import { resolveHomeWorkingDirectoryState } from './resolveHomeWorkingDirectoryState';

describe('resolveHomeWorkingDirectoryState', () => {
  it('shows an interactive picker when the run has a working directory and user can configure', () => {
    expect(
      resolveHomeWorkingDirectoryState({
        canConfigureResource: true,
        showsWorkingDirectory: true,
      }),
    ).toBe('interactive');
  });

  it('hides the picker when the run has no working directory', () => {
    expect(
      resolveHomeWorkingDirectoryState({
        canConfigureResource: true,
        showsWorkingDirectory: false,
      }),
    ).toBe('hidden');
  });

  it('falls back to readonly when user lacks edit access on the shared agent', () => {
    expect(
      resolveHomeWorkingDirectoryState({
        canConfigureResource: false,
        showsWorkingDirectory: true,
      }),
    ).toBe('readonly');
  });
});
