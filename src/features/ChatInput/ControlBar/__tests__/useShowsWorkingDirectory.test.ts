/**
 * @vitest-environment happy-dom
 */
import type * as NorthCXConstModule from '@northcx/const';
import type { NorthCXAgentAgencyConfig } from '@northcx/types';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAgentStore } from '@/store/agent';

import { resolveShowsWorkingDirectory, useShowsWorkingDirectory } from '../useShowsWorkingDirectory';

// The EFFECTIVE config (shared row + this member's per-user device override),
// as `useEffectiveAgencyConfig` would resolve it. The raw shared row lives in
// the real agent store so store-derived selectors see what they see in prod.
const effective = vi.hoisted(() => ({
  agencyConfig: undefined as NorthCXAgentAgencyConfig | undefined,
  workspaceScoped: false,
}));

vi.mock('@northcx/const', async (importOriginal) => ({
  ...(await importOriginal<typeof NorthCXConstModule>()),
  isDesktop: true,
}));

vi.mock('@/helpers/gatewayMode', () => ({
  resolveGatewayModeEnabled: () => true,
  useIsGatewayModeEnabled: () => true,
}));

vi.mock('@/features/ChatInput/hooks/useTopicId', () => ({ useTopicId: () => 'topic-1' }));

vi.mock('@/hooks/useEffectiveAgencyConfig', () => ({
  useEffectiveAgencyConfig: () => ({
    agencyConfig: effective.agencyConfig,
    workspaceScoped: effective.workspaceScoped,
  }),
}));

const AGENT_ID = 'agent-1';

const setSharedAgent = (agent: {
  agencyConfig?: NorthCXAgentAgencyConfig;
  workspaceId?: string;
}) => {
  useAgentStore.setState({
    agentMap: { [AGENT_ID]: { id: AGENT_ID, visibility: 'public', ...agent } },
  });
};

beforeEach(() => {
  effective.agencyConfig = undefined;
  effective.workspaceScoped = false;
  useAgentStore.setState({ agentMap: {} });
});

describe('useShowsWorkingDirectory (desktop)', () => {
  // Regression: a workspace member's "Local device" pick lives in
  // their per-user override, never in the shared row. The picker must follow
  // the effective target — a shared-row-only runtime mode can never be `local`
  // for a workspace agent, which hid the directory picker.
  it.each([
    ['no target yet', undefined],
    ['cloud sandbox', { executionTarget: 'sandbox' } as NorthCXAgentAgencyConfig],
  ])(
    'shows the working directory picker when a workspace member overrides a shared row (%s) with local',
    (_, sharedAgencyConfig) => {
      setSharedAgent({ agencyConfig: sharedAgencyConfig, workspaceId: 'ws-1' });
      effective.agencyConfig = {
        ...sharedAgencyConfig,
        boundDeviceId: 'personal-device',
        executionTarget: 'local',
      };
      effective.workspaceScoped = false;

      const { result } = renderHook(() => useShowsWorkingDirectory(AGENT_ID));

      expect(result.current).toBe(true);
    },
  );

  it('keeps the device-scoped picker for a workspace-scoped shared local target bound to a workspace device', () => {
    const shared: NorthCXAgentAgencyConfig = {
      boundDeviceId: 'workspace-device',
      executionTarget: 'local',
    };
    setSharedAgent({ agencyConfig: shared, workspaceId: 'ws-1' });
    effective.agencyConfig = shared;
    effective.workspaceScoped = true;

    const { result } = renderHook(() => useShowsWorkingDirectory(AGENT_ID));

    expect(result.current).toBe(true);
  });

  it('hides the picker when the member override targets the cloud sandbox', () => {
    setSharedAgent({
      agencyConfig: { boundDeviceId: 'workspace-device', executionTarget: 'local' },
      workspaceId: 'ws-1',
    });
    effective.agencyConfig = { executionTarget: 'sandbox' };
    effective.workspaceScoped = false;

    const { result } = renderHook(() => useShowsWorkingDirectory(AGENT_ID));

    expect(result.current).toBe(false);
  });

  it('shows the picker for a personal agent running locally', () => {
    const shared: NorthCXAgentAgencyConfig = { executionTarget: 'local' };
    setSharedAgent({ agencyConfig: shared });
    effective.agencyConfig = shared;

    const { result } = renderHook(() => useShowsWorkingDirectory(AGENT_ID));

    expect(result.current).toBe(true);
  });

  it('always shows the picker for a heterogeneous agent, even on a sandbox target', () => {
    const shared: NorthCXAgentAgencyConfig = {
      executionTarget: 'sandbox',
      heterogeneousProvider: { command: 'claude', type: 'claude-code' },
    };
    setSharedAgent({ agencyConfig: shared });
    effective.agencyConfig = shared;

    const { result } = renderHook(() => useShowsWorkingDirectory(AGENT_ID, true));

    expect(result.current).toBe(true);
  });
});

describe('resolveShowsWorkingDirectory (web)', () => {
  const web = {
    alwaysShowWorkspace: false,
    clientExecutionAvailable: false,
    deviceRoutingAvailable: true,
    isHetero: false,
    workspaceScoped: false,
  };

  it('routes a bound local target to the device-scoped picker', () => {
    expect(
      resolveShowsWorkingDirectory({
        ...web,
        agencyConfig: { boundDeviceId: 'desktop-device', executionTarget: 'local' },
      }),
    ).toBe(true);
  });

  it('hides it for a coding agent whose device is not chosen yet', () => {
    expect(
      resolveShowsWorkingDirectory({
        ...web,
        agencyConfig: { boundDeviceId: undefined, executionTarget: 'device' },
        isHetero: true,
      }),
    ).toBe(false);
  });

  it('hides it on the cloud sandbox, even when the workspace is forced on', () => {
    expect(
      resolveShowsWorkingDirectory({
        ...web,
        agencyConfig: { executionTarget: 'sandbox' },
        alwaysShowWorkspace: true,
      }),
    ).toBe(false);
  });

  it('hides it for a plain web agent, which runs in the sandbox', () => {
    // On web a `local` target coerces to `sandbox`: there is no client to run on.
    expect(
      resolveShowsWorkingDirectory({ ...web, agencyConfig: { executionTarget: 'local' } }),
    ).toBe(false);
  });
});
