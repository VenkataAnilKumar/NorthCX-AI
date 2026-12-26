'use client';

import { Button } from '@lobehub/ui';
import { isDesktop } from '@northcx/const';
import { RENDERER_HANDLED_LINK_ATTR } from '@northcx/desktop-bridge';
import type { MouseEvent, ReactNode } from 'react';
import { memo, useCallback } from 'react';

import { useWorkspaces } from '@/business/client/hooks/useWorkspaces';
import { parseInternalLink } from '@/features/EntityLink';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';

interface BriefActionLinkProps {
  children: ReactNode;
  className?: string;
  /** Renders the filled primary variant used for a card's leading action. */
  primary?: boolean;
  url?: string;
}

/**
 * A `type: 'link'` brief action.
 *
 * A bare `<a href>` is a document navigation: on the web it throws away the
 * whole SPA. Internal destinations therefore route through React Router
 * instead.
 *
 * The `href` stays on the anchor so middle-click / copy-link still work, and
 * `RENDERER_HANDLED_LINK_ATTR` tells the desktop preload interceptor this
 * click is already claimed.
 */
export const BriefActionLink = memo<BriefActionLinkProps>(
  ({ children, className, primary, url }) => {
    const navigate = useWorkspaceAwareNavigate();
    const workspaces = useWorkspaces();

    const reference = parseInternalLink(
      url,
      typeof window === 'undefined' ? undefined : window.location.origin,
      workspaces.map((workspace) => workspace.slug),
    );
    const isRendererHandled = !!reference;

    const handleClick = useCallback(
      (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
        // External destinations (billing, docs) stay plain anchors.
        if (!reference) return;
        if (event.button !== 0) return;

        // On the web a modifier-click means "open in a new tab", so let the
        // browser handle it. Desktop has no tabs for it to open.
        const modifierClick = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
        if (!isDesktop && modifierClick) return;

        event.preventDefault();

        // A path that already carries its workspace slug must not be prefixed twice.
        navigate(
          reference.pathname,
          'workspaceSlug' in reference && reference.workspaceSlug ? { escape: true } : undefined,
        );
      },
      [navigate, reference],
    );

    return (
      <Button
        {...(isRendererHandled ? { [RENDERER_HANDLED_LINK_ATTR]: 'true' } : {})}
        className={className}
        href={url}
        shape={'round'}
        variant={primary ? 'primary' : 'outline'}
        onClick={handleClick}
      >
        {children}
      </Button>
    );
  },
);

BriefActionLink.displayName = 'BriefActionLink';
