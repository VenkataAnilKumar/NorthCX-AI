import { renderHook } from '@testing-library/react';
import { FileText, HomeIcon, ListTodo, SearchIcon } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFeatureNavItems } from './useFeatureNavItems';

const mocks = vi.hoisted(() => ({
  pagesHidden: false,
  workspaceSlug: null as null | string,
}));

vi.mock('@/hooks/useNavLayout', () => ({
  useNavLayout: () => ({
    topNavItems: [
      { icon: SearchIcon, key: 'search', onClick: vi.fn(), title: 'Search' },
      { icon: HomeIcon, key: 'home', title: 'Home', url: '/' },
      { icon: ListTodo, key: 'tasks', title: 'Tasks', url: '/tasks' },
      { hidden: mocks.pagesHidden, icon: FileText, key: 'pages', title: 'Pages', url: '/page' },
    ],
  }),
}));

vi.mock('@/business/client/hooks/useActiveWorkspaceSlug', () => ({
  useActiveWorkspaceSlug: () => mocks.workspaceSlug,
}));

const keysOf = () => renderHook(() => useFeatureNavItems()).result.current.map((i) => i.key);

beforeEach(() => {
  mocks.pagesHidden = false;
  mocks.workspaceSlug = null;
});

describe('useFeatureNavItems', () => {
  it('keeps the desktop destinations the tab bar does not cover, in sidebar order', () => {
    // Search has the home search bar; home lives in the tab bar.
    expect(keysOf()).toEqual(['tasks', 'pages']);
  });

  it('leaves out what the desktop sidebar hides', () => {
    mocks.pagesHidden = true;

    expect(keysOf()).toEqual(['tasks']);
  });

  it('adds the workspace settings entry inside a workspace', () => {
    mocks.workspaceSlug = 'acme';

    expect(keysOf()).toEqual(['tasks', 'pages', 'settings']);
  });

  it('gives every item a destination the shortcut can navigate to', () => {
    mocks.workspaceSlug = 'acme';

    const items = renderHook(() => useFeatureNavItems()).result.current;

    expect(items.every((item) => typeof item.url === 'string' && item.url.startsWith('/'))).toBe(
      true,
    );
  });
});
