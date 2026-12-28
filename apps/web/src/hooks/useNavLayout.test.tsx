import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PINNED_KEYS } from '@/features/HomeSidebar/Header/headerItems';

interface GlobalStateMock {
  toggleCommandMenu: () => void;
}

const mocks = vi.hoisted(() => ({
  activeWorkspaceSlug: null as string | null,
  permissions: [] as string[],
}));

vi.mock('@/northcx/shared/data', () => ({
  useCan: (permission: string) => mocks.permissions.includes(permission),
}));

vi.mock('@/config/routes', () => ({
  getRouteById: (id: string) => ({
    icon: () => id,
  }),
}));

vi.mock('@/store/global', () => ({
  useGlobalStore: (selector: (state: GlobalStateMock) => unknown) =>
    selector({ toggleCommandMenu: vi.fn() }),
}));

vi.mock('@/store/serverConfig', () => ({
  featureFlagsSelectors: 'featureFlags',
  useServerConfigStore: () => ({ hideGitHub: false }),
}));

vi.mock('@/business/client/hooks/useActiveWorkspaceSlug', () => ({
  useActiveWorkspaceSlug: () => mocks.activeWorkspaceSlug,
}));

describe('useNavLayout', () => {
  beforeEach(() => {
    mocks.activeWorkspaceSlug = null;
    mocks.permissions = [];
  });

  it.each([null, 'acme'])('keeps a task page under Tasks (workspace: %s)', async (slug) => {
    mocks.activeWorkspaceSlug = slug as typeof mocks.activeWorkspaceSlug;
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());
    const tasks = result.current.topNavItems.find((item) => item.key === 'tasks');
    expect(tasks?.additionalActiveTabs).toEqual(['task']);
  });

  it('does not list Pages, which now lives in Docs', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());

    const navKeys = result.current.topNavItems.map((item) => item.key);

    expect(navKeys).not.toContain('pages');
    expect(navKeys).toContain('resource');
  });

  it('leaves the Marketplace, Skills and Memory out: they are not customer-service work', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());

    const keys = result.current.topNavItems.map((item) => item.key);
    for (const key of ['community', 'memories', 'skills']) expect(keys).not.toContain(key);
  });

  it('gives every NorthCX page its place in the side menu', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());
    const pages = result.current.topNavItems.filter((item) => item.group).map((item) => item.key);

    expect(pages).toContain('policies');
    expect(pages.filter((key) => !PINNED_KEYS.has(key))).toEqual([]);
  });

  it('shows each page for admins only to someone who may use it', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const shown = () =>
      renderHook(() => useNavLayout())
        .result.current.topNavItems.filter((item) => item.group && 'hidden' in item && !item.hidden)
        .map((item) => item.key);

    expect(shown()).toEqual([]);
    mocks.permissions = ['audit:read'];
    expect(shown()).toEqual(['audit-log']);
    mocks.permissions = ['insights:read'];
    expect(shown()).toEqual(['alerts', 'costs']);
    mocks.permissions = ['audit:read', 'keys:manage'];
    expect(shown()).toEqual(['people', 'connections', 'audit-log']);
  });
});
