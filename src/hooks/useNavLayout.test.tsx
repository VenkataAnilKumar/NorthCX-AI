import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PINNED_KEYS } from '@/features/HomeSidebar/Header/headerItems';

interface GlobalStateMock {
  toggleCommandMenu: () => void;
}

const mocks = vi.hoisted(() => ({
  activeWorkspaceSlug: null as string | null,
  enableDashboard: false,
  permissions: [] as string[],
  showMarket: true,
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

const ENABLE_DASHBOARD = 'enableDashboard';
vi.mock('@/store/serverConfig', () => ({
  featureFlagsSelectors: 'featureFlags',
  serverConfigSelectors: { enableDashboard: ENABLE_DASHBOARD },
  useServerConfigStore: (selector: unknown) =>
    selector === ENABLE_DASHBOARD
      ? mocks.enableDashboard
      : { hideGitHub: false, showMarket: mocks.showMarket },
}));

vi.mock('@/store/user', () => ({
  useUserStore: () => false,
}));

vi.mock('@/store/user/selectors', () => ({
  labPreferSelectors: { enableProjects: vi.fn() },
}));

vi.mock('@/business/client/hooks/useActiveWorkspaceSlug', () => ({
  useActiveWorkspaceSlug: () => mocks.activeWorkspaceSlug,
}));

describe('useNavLayout', () => {
  beforeEach(() => {
    mocks.activeWorkspaceSlug = null;
    mocks.showMarket = true;
    mocks.enableDashboard = false;
    mocks.permissions = [];
  });

  const dashboardItem = async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());
    return result.current.topNavItems.find((item) => item.key === 'dashboard');
  };

  // Boards stay reachable at /dashboard and from widget links; the home
  // sidebar no longer carries an entry for them.
  it.each([null, 'northcx-team'])(
    'keeps Dashboards out of the home sidebar even with the flag on (workspace: %s)',
    async (slug) => {
      mocks.enableDashboard = true;
      mocks.activeWorkspaceSlug = slug as typeof mocks.activeWorkspaceSlug;
      expect(await dashboardItem()).toBeUndefined();
    },
  );

  const goalsItem = async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());
    return result.current.topNavItems.find((item) => item.key === 'goals');
  };

  it.each([null, 'acme'])('merges Goals into Tasks (workspace: %s)', async (slug) => {
    mocks.activeWorkspaceSlug = slug as typeof mocks.activeWorkspaceSlug;
    expect(await goalsItem()).toBeUndefined();

    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());
    const tasks = result.current.topNavItems.find((item) => item.key === 'tasks');
    expect(tasks?.additionalActiveTabs).toEqual(['goals', 'goal', 'task']);
  });

  it('does not list Pages, which now lives in Docs', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());

    const navKeys = [...result.current.topNavItems, ...result.current.bottomMenuItems].map(
      (item) => item.key,
    );

    expect(navKeys).not.toContain('pages');
    expect(navKeys).toContain('resource');
  });

  it('leaves Generation, Skills and Memory out: they are not customer-service work', async () => {
    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());

    expect(result.current.bottomMenuItems.map((item) => item.key)).toEqual(['community']);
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

  it('hides the Marketplace when the market is off', async () => {
    mocks.showMarket = false;

    const { useNavLayout } = await import('./useNavLayout');
    const { result } = renderHook(() => useNavLayout());

    expect(result.current.bottomMenuItems[0].hidden).toBe(true);
  });
});
