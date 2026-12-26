/**
 * @vitest-environment happy-dom
 */
import { RENDERER_HANDLED_LINK_ATTR } from '@northcx/desktop-bridge';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityLinkHostProvider } from '../host';
import Render from './index';
import { InternalEntityPreview } from './InternalEntityPreview';

const mockConst = vi.hoisted(() => ({
  isDesktop: false,
}));

vi.mock('@northcx/const', async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  get isDesktop() {
    return mockConst.isDesktop;
  },
}));

vi.mock('@lobehub/ui', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const factories: ((original: typeof importOriginal) => unknown)[] = [
    async (importOriginal) => ({
      ...((await importOriginal()) as Record<string, unknown>),
      ActionIcon: ({ icon: _icon, onClick, title, ...rest }: any) => (
        <button {...rest} aria-label={title} type="button" onClick={onClick} />
      ),
    }),
    async (importOriginal) => ({
      ...(await importOriginal<object>()),
      // Keep content mounted after dismissal to model the popover's exit animation.
      Popover: ({ children, content, onOpenChange }: any) => (
        <div onMouseEnter={() => onOpenChange?.(true)} onMouseLeave={() => onOpenChange?.(false)}>
          {children}
          {content}
        </div>
      ),
    }),
  ];
  const merged: Record<string, unknown> = { ...actual };
  for (const factory of factories) {
    const part = (await factory(importOriginal)) as Record<string, unknown>;
    for (const [key, value] of Object.entries(part)) if (value !== actual[key]) merged[key] = value;
  }
  return merged;
});

// `enableMessageLinkIcon` is read via useUserStore(selector). We drive the
// selector's return value through this module-level flag so each case can flip
// the "Link Icon" setting on/off without a real store.
let mockShowIcon = true;
const mockOpenInBrowserTab = vi.fn();
const mockNavigate = vi.fn();
const mockOpenAgentDetail = vi.fn();
const mockOpenDocument = vi.fn();
const mockOpenTaskDetail = vi.fn();

vi.mock('@/business/client/hooks/useWorkspaces', () => ({
  useWorkspaces: () => [{ id: 'ws-1', slug: 'northcx-team' }],
}));

vi.mock('@/features/Workspace/useWorkspaceAwareNavigate', () => ({
  useWorkspaceAwareNavigate: () => mockNavigate,
}));

// What the entity preview replica holds for this case (null = unresolved).
let mockEntityPreview: {
  description?: string;
  title?: string;
} | null = null;

vi.mock('./useEntityPreview', () => ({
  useEntityPreview: () => ({
    error: undefined,
    isConfirmed: true,
    isHydrated: true,
    isValidating: false,
    preview: mockEntityPreview ?? undefined,
    revalidate: vi.fn(),
    title: mockEntityPreview?.title,
  }),
}));

// The active agent's document-list replica, already loaded.
vi.mock('@/store/agentDocument', () => ({
  agentDocumentActions: { fetchDocumentList: vi.fn(), useFetchDocumentList: vi.fn() },
  agentDocumentSelectors: {
    getDocumentList: (agentId?: string) => () =>
      agentId ? [{ documentId: 'docs_doc1', id: 'agent-document-1' }] : undefined,
  },
  useAgentDocumentStore: (selector: (state: unknown) => unknown) => selector({}),
}));

vi.mock('@/store/agent', () => ({
  useAgentStore: (selector: (state: unknown) => unknown) => selector({ activeAgentId: 'agt_1' }),
}));

vi.mock('@/store/chat', () => ({
  useChatStore: (selector: (state: unknown) => unknown) =>
    selector({
      openAgentDetail: mockOpenAgentDetail,
      openDocument: mockOpenDocument,
      openTaskDetail: mockOpenTaskDetail,
    }),
}));

vi.mock('@/store/user', () => ({
  useUserStore: (selector: (s: unknown) => unknown) => selector(undefined),
}));

vi.mock('@/store/user/selectors', () => ({
  userGeneralSettingsSelectors: {
    enableMessageLinkIcon: () => mockShowIcon,
  },
}));

const mockOpenTrustedExternalUrl = vi.fn();

vi.mock('@/utils/openTrustedExternalUrl', () => ({
  openTrustedExternalUrl: (url: string) => mockOpenTrustedExternalUrl(url),
}));

vi.mock('@/hooks/useAppOrigin', () => ({
  useAppOrigin: () => 'https://app.example.com',
}));

vi.mock('@/store/global', () => ({
  useGlobalStore: (selector: (s: unknown) => unknown) =>
    selector({ openInBrowserTab: mockOpenInBrowserTab }),
}));

const renderLink = (properties: Record<string, unknown>) =>
  render(
    <Render id="msg-1" node={{ properties }} tagName="northcxLink" type="element">
      {null}
    </Render>,
  );

/** The same link inside a host that declares what it can open in a panel. */
const renderLinkInHost = (properties: Record<string, unknown>, portal: boolean) =>
  render(
    <EntityLinkHostProvider portal={portal}>
      <Render id="msg-1" node={{ properties }} tagName="northcxLink" type="element">
        {null}
      </Render>
    </EntityLinkHostProvider>,
  );

afterEach(() => {
  mockShowIcon = true;
  mockConst.isDesktop = false;
  mockEntityPreview = null;
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Link Render — message link icon toggle', () => {
  describe('when enableMessageLinkIcon is ON (default)', () => {
    it('marks a generic link with a globe and asks no icon service', () => {
      mockShowIcon = true;
      const { container } = renderLink({
        linkHref: 'https://thecoffee.club',
        linkKind: 'generic',
        linkLabel: 'https://thecoffee.club',
      });
      const anchor = container.querySelector('a')!;
      expect(anchor).toBeTruthy();
      expect(anchor.getAttribute('href')).toBe('https://thecoffee.club');
      expect(anchor.querySelector('svg')).toBeTruthy();
      expect(anchor.querySelector('img')).toBeNull();
      expect(anchor.textContent).toContain('https://thecoffee.club');
    });

    it('renders a github link with an icon (svg)', () => {
      mockShowIcon = true;
      const { container } = renderLink({
        linkHref: 'https://github.com/northcx/northcx',
        linkKind: 'github',
        linkLabel: 'northcx/northcx',
      });
      const anchor = container.querySelector('a')!;
      expect(anchor.querySelector('span')).toBeTruthy();
      expect(anchor.querySelector('svg')).toBeTruthy();
    });
  });

  describe('when enableMessageLinkIcon is OFF', () => {
    it('renders a generic link as a plain anchor with NO icon', () => {
      mockShowIcon = false;
      const { container } = renderLink({
        linkHref: 'https://thecoffee.club',
        linkKind: 'generic',
        linkLabel: 'https://thecoffee.club',
      });
      const anchor = container.querySelector('a')!;
      expect(anchor).toBeTruthy();
      expect(anchor.getAttribute('href')).toBe('https://thecoffee.club');
      // no icon span, no favicon img — copies cleanly into email/other apps
      expect(anchor.querySelector('span')).toBeNull();
      expect(anchor.querySelector('img')).toBeNull();
      expect(anchor.textContent).toBe('https://thecoffee.club');
    });

    it('drops the icon for every link kind (github / linear / email)', () => {
      mockShowIcon = false;
      for (const properties of [
        {
          linkHref: 'https://github.com/northcx/northcx',
          linkKind: 'github',
          linkLabel: 'northcx/northcx',
        },
        { linkHref: 'https://linear.app/x/issue/ABC-1', linkKind: 'linear', linkLabel: 'ABC-1' },
        { linkHref: 'mailto:a@b.com', linkKind: 'email', linkLabel: 'a@b.com' },
      ]) {
        const { container } = renderLink(properties);
        const anchor = container.querySelector('a')!;
        expect(anchor.querySelector('span')).toBeNull();
        expect(anchor.querySelector('svg')).toBeNull();
        expect(anchor.querySelector('img')).toBeNull();
      }
    });
  });
});

describe('Link Render — internal entities', () => {
  it('preserves preview details during dismissal and refreshes them when reopened', () => {
    mockEntityPreview = {
      description: 'Publish external workspace resources',
      title: 'Workspace publishing',
    };
    const { container, getByText } = render(
      <InternalEntityPreview
        fallbackTitle="Task"
        reference={{ pathname: '/task/T-198', taskId: 'T-198', type: 'task' }}
      >
        <span>Preview trigger</span>
      </InternalEntityPreview>,
    );
    fireEvent.mouseEnter(container.firstElementChild!);
    expect(getByText('Publish external workspace resources')).toBeInTheDocument();

    fireEvent.mouseLeave(container.firstElementChild!);
    expect(getByText('Publish external workspace resources')).toBeInTheDocument();

    mockEntityPreview = { description: 'Updated description', title: 'Updated task' };
    fireEvent.mouseEnter(container.firstElementChild!);
    expect(getByText('Updated description')).toBeInTheDocument();
    expect(getByText('Updated task')).toBeInTheDocument();
  });

  it('replaces a pasted URL label with the resolved entity title', () => {
    // A raw task URL says nothing about what it points to; once the
    // entity resolves, the link reads as its title.
    mockEntityPreview = { title: 'Gateway 消息队列重建' };

    const { container } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: '/task/T-198',
    });

    const anchor = container.querySelector('a')!;
    expect(anchor.textContent).toBe('Gateway 消息队列重建');
    expect(anchor.getAttribute('href')).toBe('/task/T-198');
  });

  it('keeps the pasted URL while the title has not resolved', () => {
    mockEntityPreview = null;

    const { container } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: '/task/T-198',
    });

    expect(container.querySelector('a')!.textContent).toBe('/task/T-198');
  });

  it('never replaces authored link text with the entity title', () => {
    mockEntityPreview = { title: 'Resolved title' };

    const { container } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'Task',
    });

    expect(container.querySelector('a')!.textContent).toBe('Task');
  });

  it('keeps a URL-shaped authored label — bare means label === href, not "looks like a URL"', () => {
    mockEntityPreview = { title: 'Resolved title' };

    const { container } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'https://docs.example',
    });

    expect(container.querySelector('a')!.textContent).toBe('https://docs.example');
  });

  it('does not resolve titles for workspace-qualified links', () => {
    // The ambient client reads the ACTIVE scope; /northcx-team/task/T-198 may
    // name a different entity there, so the URL stays.
    mockEntityPreview = { title: 'Wrong-scope title' };

    const { container } = renderLink({
      linkHref: '/northcx-team/task/T-198',
      linkKind: 'generic',
      linkLabel: '/northcx-team/task/T-198',
    });

    expect(container.querySelector('a')!.textContent).toBe('/northcx-team/task/T-198');
  });

  it('opens official document links in the conversation portal', () => {
    const { getByRole } = renderLink({
      linkHref: '/agent/agt_1/docs/doc1',
      linkKind: 'generic',
      linkLabel: 'Research notes',
    });

    fireEvent.click(getByRole('link', { name: 'Research notes' }));

    expect(mockOpenDocument).toHaveBeenCalledWith('docs_doc1', 'agent-document-1');
    expect(getByRole('link', { name: 'Research notes' })).toHaveAttribute(
      'href',
      '/agent/agt_1/docs/doc1',
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('opens page links as the standalone page on mobile instead of the portal modal', () => {
    vi.stubGlobal('__MOBILE__', true);

    try {
      const { getByRole } = renderLink({
        linkHref: '/page/doc1',
        linkKind: 'generic',
        linkLabel: 'Meeting notes',
      });

      fireEvent.click(getByRole('link', { name: 'Meeting notes' }));

      expect(mockNavigate).toHaveBeenCalledWith('/page/doc1');
      expect(mockOpenDocument).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('opens tasks and agents in their portal views', () => {
    const task = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'T-198',
    });
    fireEvent.click(task.getByRole('link', { name: 'T-198' }));
    expect(mockOpenTaskDetail).toHaveBeenCalledWith('T-198');
    task.unmount();

    const agent = renderLink({
      linkHref: '/agent/agt_1',
      linkKind: 'generic',
      linkLabel: 'Research agent',
    });
    fireEvent.click(agent.getByRole('link', { name: 'Research agent' }));
    expect(mockOpenAgentDetail).toHaveBeenCalledWith('agt_1');
  });

  it('preserves modifier-click browser behavior on web', () => {
    const { getByRole } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'T-198',
    });

    fireEvent.click(getByRole('link', { name: 'T-198' }), { metaKey: true });

    expect(mockOpenTaskDetail).not.toHaveBeenCalled();
  });

  it('takes over modifier-clicks on desktop, which has no new tab to open', () => {
    mockConst.isDesktop = true;

    const { getByRole } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'T-198',
    });

    fireEvent.click(getByRole('link', { name: 'T-198' }), { metaKey: true });

    expect(mockOpenTaskDetail).toHaveBeenCalledWith('T-198');
  });
});

// The desktop preload intercepts every anchor click in the capture phase and, unless
// the renderer has claimed the link, stops propagation before React's onClick runs.
// Dropping this attribute would silently send internal links to the system browser.
describe('Link Render — desktop preload contract', () => {
  it('marks internal entity links as renderer-handled', () => {
    const { getByRole } = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'Task',
    });

    expect(getByRole('link', { name: 'Task' })).toHaveAttribute(RENDERER_HANDLED_LINK_ATTR, 'true');
  });

  it('leaves external links unclaimed so the preload opens them in the system browser', () => {
    const { container } = renderLink({
      linkHref: 'https://github.com/northcx/northcx',
      linkKind: 'github',
      linkLabel: 'northcx/northcx',
    });

    expect(container.querySelector('a')).not.toHaveAttribute(RENDERER_HANDLED_LINK_ATTR);
  });
});

describe('Link Render — open an external link in the side browser', () => {
  const renderExternal = () =>
    renderLink({
      linkHref: 'http://localhost:3022/observability/context',
      linkKind: 'generic',
      linkLabel: 'http://localhost:3022/observability/context',
    });

  it('offers the side-browser action on desktop', () => {
    mockConst.isDesktop = true;

    const { container } = renderExternal();
    const action = container.querySelector('[data-side-browser]')!;
    expect(action).toBeTruthy();

    fireEvent.click(action);

    expect(mockOpenInBrowserTab).toHaveBeenCalledWith(
      'http://localhost:3022/observability/context',
    );
  });

  it("opens the page in the host's side browser when the host has one", () => {
    mockConst.isDesktop = true;
    const openInHostBrowser = vi.fn();

    const { container } = render(
      <EntityLinkHostProvider portal onOpenSideBrowser={openInHostBrowser}>
        <Render
          id="msg-1"
          tagName="northcxLink"
          type="element"
          node={{
            properties: {
              linkHref: 'http://localhost:3022/observability/context',
              linkKind: 'generic',
              linkLabel: 'http://localhost:3022/observability/context',
            },
          }}
        >
          {null}
        </Render>
      </EntityLinkHostProvider>,
    );
    fireEvent.click(container.querySelector('[data-side-browser]')!);

    expect(openInHostBrowser).toHaveBeenCalledWith('http://localhost:3022/observability/context');
    // The working sidebar is not on this page; a request left for it would pop it open later.
    expect(mockOpenInBrowserTab).not.toHaveBeenCalled();
  });

  it('keeps the action OUTSIDE the anchor, or the preload would swallow its click', () => {
    mockConst.isDesktop = true;

    const { container } = renderExternal();

    // The preload intercepts clicks via closest('a') in the capture phase, so an
    // action nested inside the link would never reach React.
    expect(container.querySelector('a [data-side-browser]')).toBeNull();
    expect(container.querySelector('[data-side-browser]')!.closest('a')).toBeNull();
  });

  it('leaves the anchor itself untouched, so a plain click still opens the system browser', () => {
    mockConst.isDesktop = true;

    const { container } = renderExternal();
    const anchor = container.querySelector('a')!;

    expect(anchor).not.toHaveAttribute(RENDERER_HANDLED_LINK_ATTR);
    expect(anchor).toHaveAttribute('target', '_blank');

    fireEvent.click(anchor);
    expect(mockOpenInBrowserTab).not.toHaveBeenCalled();
  });

  it('hides the action on web', () => {
    mockConst.isDesktop = false;
    const web = renderExternal();
    expect(web.container.querySelector('[data-side-browser]')).toBeNull();
  });

  it('hides the action for non-web links (mailto) and for portal-bound internal links', () => {
    mockConst.isDesktop = true;

    const email = renderLink({
      linkHref: 'mailto:a@b.com',
      linkKind: 'email',
      linkLabel: 'a@b.com',
    });
    expect(email.container.querySelector('[data-side-browser]')).toBeNull();
    email.unmount();

    const internal = renderLink({
      linkHref: '/task/T-198',
      linkKind: 'generic',
      linkLabel: 'Task',
    });
    expect(internal.container.querySelector('[data-side-browser]')).toBeNull();
  });

  it('navigates non-entity app routes without leaving the SPA', () => {
    const { getByRole } = renderLink({
      linkHref: '/settings/profile',
      linkKind: 'generic',
      linkLabel: 'Profile settings',
    });

    fireEvent.click(getByRole('link', { name: 'Profile settings' }));

    expect(mockNavigate).toHaveBeenCalledWith('/settings/profile');
  });

  it('preserves workspace prefixes for workspace-qualified SPA routes', () => {
    const { getByRole } = renderLink({
      linkHref: '/northcx-team/tasks',
      linkKind: 'generic',
      linkLabel: 'Workspace tasks',
    });

    fireEvent.click(getByRole('link', { name: 'Workspace tasks' }));

    expect(mockNavigate).toHaveBeenCalledWith('/northcx-team/tasks', { escape: true });
  });

  it('opens a task from another workspace beside the chat, scoped to that workspace', () => {
    const { getByRole } = renderLink({
      linkHref: '/northcx-team/task/T-198',
      linkKind: 'generic',
      linkLabel: 'Workspace task',
    });

    fireEvent.click(getByRole('link', { name: 'Workspace task' }));

    expect(mockOpenTaskDetail).toHaveBeenCalledWith('T-198', { id: 'ws-1', slug: 'northcx-team' });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('still navigates other workspace-qualified entities into their workspace', () => {
    const { getByRole } = renderLink({
      linkHref: '/northcx-team/agent/agt_9',
      linkKind: 'generic',
      linkLabel: 'Workspace agent',
    });

    fireEvent.click(getByRole('link', { name: 'Workspace agent' }));

    expect(mockNavigate).toHaveBeenCalledWith('/northcx-team/agent/agt_9', { escape: true });
    expect(mockOpenAgentDetail).not.toHaveBeenCalled();
  });

  it('preserves a different agent context for agent-scoped document links', () => {
    const { getByRole } = renderLink({
      linkHref: '/agent/agt_other/docs/docs_1',
      linkKind: 'generic',
      linkLabel: 'Another agent document',
    });

    fireEvent.click(getByRole('link', { name: 'Another agent document' }));

    expect(mockNavigate).toHaveBeenCalledWith('/agent/agt_other/docs/docs_1', { escape: true });
    expect(mockOpenDocument).not.toHaveBeenCalled();
  });
});

describe('Link Render — host portal scope', () => {
  it('navigates instead of opening a detail when the host has no panel', () => {
    const { getByRole } = renderLinkInHost(
      { linkHref: '/task/T-198', linkKind: 'generic', linkLabel: 'Task' },
      false,
    );

    fireEvent.click(getByRole('link', { name: 'Task' }));

    // A full-screen reader covers the page: a panel opened behind it would be
    // invisible, so the entity's own route is the only destination that works.
    expect(mockNavigate).toHaveBeenCalledWith('/task/T-198');
    expect(mockOpenTaskDetail).not.toHaveBeenCalled();
  });

  it('navigates a task from another workspace when the host has no panel', () => {
    const { getByRole } = renderLinkInHost(
      { linkHref: '/northcx-team/task/T-198', linkKind: 'generic', linkLabel: 'Workspace task' },
      false,
    );

    fireEvent.click(getByRole('link', { name: 'Workspace task' }));

    expect(mockNavigate).toHaveBeenCalledWith('/northcx-team/task/T-198', { escape: true });
    expect(mockOpenTaskDetail).not.toHaveBeenCalled();
  });
});
