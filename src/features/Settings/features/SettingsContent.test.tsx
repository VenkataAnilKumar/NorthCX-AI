import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServerConfigStoreProvider } from '@/store/serverConfig/Provider';

import SettingsContent from './SettingsContent';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('@/features/Workspace/useWorkspaceAwareNavigate', () => ({
  useWorkspaceAwareNavigate: () => navigate,
}));
vi.mock('@/features/SettingsSearch/anchor', () => ({ useSettingsAnchorScroll: vi.fn() }));
vi.mock('@/features/NavHeader', () => ({ default: () => null }));
vi.mock('./tabTitles', () => ({ useSettingsTabTitle: () => 'Title' }));
vi.mock('./componentMap', () => ({ componentMap: { about: () => <p>about page</p> } }));

const open = (activeTab: string, mobile = false) =>
  render(<SettingsContent activeTab={activeTab} mobile={mobile} />, {
    wrapper: ServerConfigStoreProvider,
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
});
