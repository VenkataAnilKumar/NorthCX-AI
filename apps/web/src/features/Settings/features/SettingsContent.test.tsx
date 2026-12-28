import { render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { initServerConfigStore, Provider } from '@/store/serverConfig/store';

import SettingsContent from './SettingsContent';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('@/features/Workspace/useWorkspaceAwareNavigate', () => ({
  useWorkspaceAwareNavigate: () => navigate,
}));
vi.mock('@/features/SettingsSearch/anchor', () => ({ useSettingsAnchorScroll: vi.fn() }));
vi.mock('@/features/NavHeader', () => ({ default: () => null }));
vi.mock('./tabTitles', () => ({ useSettingsTabTitle: () => 'Title' }));
vi.mock('./componentMap', () => ({
  componentMap: { about: () => <p>about page</p>, usage: () => <p>usage page</p> },
}));

const open = (
  activeTab: string,
  mobile = false,
  { enableBusinessFeatures = false, serverConfigInit = true } = {},
) =>
  render(<SettingsContent activeTab={activeTab} mobile={mobile} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <Provider
        createStore={() =>
          initServerConfigStore({
            serverConfig: { aiProvider: {}, enableBusinessFeatures, telemetry: {} },
            serverConfigInit,
          })
        }
      >
        {children}
      </Provider>
    ),
  });

describe('SettingsContent', () => {
  beforeEach(() => navigate.mockClear());

  it.each([false, true])('opens a tab that has a page (mobile: %s)', (mobile) => {
    const { getByText } = open('about', mobile);

    expect(getByText('about page')).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([false, true])('sends a removed page to the settings home (mobile: %s)', (mobile) => {
    const { container } = open('apikey', mobile);

    expect(container.textContent).toBe('');
    expect(navigate).toHaveBeenCalledWith('/settings', { escape: true, replace: true });
  });

  it('sends an old name to the page that took its place', () => {
    open('common');

    expect(navigate).toHaveBeenCalledWith('/settings/appearance', { escape: true, replace: true });
  });

  it.each([false, true])(
    'sends a plan page to settings where no plans are sold (mobile: %s)',
    (mobile) => {
      const { container } = open('usage', mobile);

      expect(container.textContent).toBe('');
      expect(navigate).toHaveBeenCalledWith('/settings', { escape: true, replace: true });
    },
  );

  it('opens a plan page where plans are sold, or before that is known', () => {
    expect(
      open('usage', true, { enableBusinessFeatures: true }).getByText('usage page'),
    ).toBeTruthy();
    expect(
      open('usage', true, { serverConfigInit: false }).getAllByText('usage page'),
    ).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });
});
