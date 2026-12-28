import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { createMemoryRouter, type RouteObject, RouterProvider, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';

import { buildLegacyMarketplaceRedirectPath, buildLegacyRedirectPath } from './legacyPathRedirect';
import { createToolSettingsRoutes, legacyMarketplaceRoutes } from './toolSettingsRoutes';

const CurrentUrl = () => {
  const { hash, pathname, search } = useLocation();
  return createElement('div', { 'data-testid': 'url' }, `${pathname}${search}${hash}`);
};

const currentUrl = createElement(CurrentUrl);
const agentPage = createElement('div', { 'data-testid': 'url' }, 'agent page');

/** A route table shaped like the real one: personal and `/:workspaceSlug` mirrors. */
const renderAt = (url: string) => {
  const settings: RouteObject = {
    children: createToolSettingsRoutes(() => ({}) as never).map((route) =>
      route.path === 'skill' || route.path === 'connector'
        ? { ...route, element: currentUrl }
        : route,
    ),
    path: 'settings',
  };
  // Beside a workspace agent route that competes for `/marketplace/agent/:id`.
  const shared: RouteObject[] = [
    ...legacyMarketplaceRoutes,
    settings,
    { element: agentPage, path: 'agent' },
    { element: agentPage, path: 'agent/:aid' },
  ];
  const router = createMemoryRouter(
    [
      {
        children: [
          { element: currentUrl, index: true },
          ...shared,
          {
            children: [{ element: currentUrl, index: true }, ...shared],
            path: ':workspaceSlug',
          },
        ],
        path: '/',
      },
    ],
    { initialEntries: [url] },
  );

  render(createElement(RouterProvider, { router }));
  return screen.getByTestId('url').textContent;
};

describe('buildLegacyRedirectPath', () => {
  it('keeps query and hash and re-applies the workspace slug', () => {
    expect(
      buildLegacyRedirectPath('/settings/connector', {
        hash: '#top',
        search: '?open=mcp-connector%3Amwe',
        workspaceSlug: 'acme',
      }),
    ).toBe('/acme/settings/connector?open=mcp-connector%3Amwe#top');
    expect(buildLegacyRedirectPath('/settings/connector')).toBe('/settings/connector');
  });
});

describe('buildLegacyMarketplaceRedirectPath', () => {
  it('reads the section after the workspace slug', () => {
    expect(
      buildLegacyMarketplaceRedirectPath('/acme/marketplace/skill/x', { workspaceSlug: 'acme' }),
    ).toBe('/acme/settings/skill');
    expect(buildLegacyMarketplaceRedirectPath('/marketplace/')).toBe('/settings/connector');
  });
});

describe('legacy URL redirects', () => {
  it.each([
    ['/settings/skill/installed', '/settings/skill'],
    ['/settings/connector/legacy?q=a#section', '/settings/connector?q=a#section'],
    ['/settings/mcp', '/settings/connector'],
    ['/settings/integrations/github', '/settings/connector'],
    ['/acme/settings/integrations/linear', '/acme/settings/connector'],
    ['/settings/messenger', '/settings/connector'],
    ['/acme/settings/messenger/telegram', '/acme/settings/connector'],
    // The removed Marketplace, and `/community`, its earlier address.
    ['/marketplace', '/settings/connector'],
    ['/community', '/settings/connector'],
    ['/acme/community?q=developer#results', '/acme/settings/connector?q=developer#results'],
    ['/marketplace/skill/installed?skill=web-search', '/settings/skill?skill=web-search'],
    ['/community/skill', '/settings/skill'],
    [
      '/acme/marketplace/connector/installed?open=mcp-connector%3Amwe',
      '/acme/settings/connector?open=mcp-connector%3Amwe',
    ],
    ['/community/mcp/notion', '/settings/connector'],
    ['/marketplace/app/slack', '/settings/connector'],
    // Sections with no replacement open Home, not an assistant in a workspace called "marketplace".
    ['/marketplace/agent', '/'],
    ['/community/agent/some-agent', '/'],
    ['/acme/community/agent/some-agent', '/acme'],
    ['/marketplace/workspace/settings', '/'],
    ['/community/whatever/deep/path', '/'],
  ])('%s → %s', (from, to) => {
    expect(renderAt(from)).toBe(to);
  });
});
