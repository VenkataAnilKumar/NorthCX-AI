import type * as BusinessConst from '@northcx/business-const';
import { describe, expect, it, vi } from 'vitest';

import { northcxHubCliGuide } from './northcxHubCliGuide';

vi.mock('@northcx/business-const', async (importOriginal) => ({
  ...(await importOriginal<typeof BusinessConst>()),
  BRANDING_CLI_PACKAGE: '@example/cli',
}));

describe('northcxHubCliGuide', () => {
  it('forbids replacing the installed lh and logging in', () => {
    expect(northcxHubCliGuide).toContain('Never install, upgrade or replace `lh` globally');
    expect(northcxHubCliGuide).toContain('never run `lh login`');
  });

  it('does not forbid running a newer CLI outright', () => {
    expect(northcxHubCliGuide).not.toMatch(/never install it/);
  });

  it('names a one-off latest-CLI run when the installed lh is too old', () => {
    expect(northcxHubCliGuide).toContain('`pnpm --package @example/cli@latest dlx lh …`');
    expect(northcxHubCliGuide).toContain('`npx -y -p @example/cli@latest lh …`');
  });

  it('documents lh device context and automatic <device_agent_files> on lh device exec', () => {
    expect(northcxHubCliGuide).toContain('`lh device context <deviceId> [path]`');
    expect(northcxHubCliGuide).toContain('`<device_agent_files>`');
  });
});
