'use client';

import { createContext, type FC, type PropsWithChildren, use } from 'react';

import { type InternalLinkReference } from './internalLink';

/**
 * Whether this surface has a side panel for entity details. The conversation,
 * the task manager and the mobile portal mount `PortalContent`, which renders
 * any view; Home and full-screen readers have no panel to open into. Defaults
 * to `true`: a host only declares itself when it cannot render details.
 */
const EntityLinkPortalContext = createContext(true);

/**
 * Where a web link's "open in side browser" goes. Unset means the agent working
 * sidebar, which only the conversation mounts; a host with its own side browser
 * (a Channel's portal) routes the page there instead.
 */
const EntityLinkSideBrowserContext = createContext<((url: string) => void) | undefined>(undefined);

export const EntityLinkHostProvider: FC<
  PropsWithChildren<{
    onOpenSideBrowser?: (url: string) => void;
    portal: boolean;
  }>
> = ({ children, onOpenSideBrowser, portal }) => (
  <EntityLinkPortalContext value={portal}>
    <EntityLinkSideBrowserContext value={onOpenSideBrowser}>
      {children}
    </EntityLinkSideBrowserContext>
  </EntityLinkPortalContext>
);

/** The host's side browser opener, when it has one — see {@link EntityLinkHostProvider}. */
export const useEntityLinkSideBrowser = (): ((url: string) => void) | undefined =>
  use(EntityLinkSideBrowserContext);

/**
 * Whether this host can open `referenceType`'s detail in a panel. A `route`
 * link has no detail of its own, so it always resolves by navigation.
 */
export const useEntityLinkPortal = (referenceType: InternalLinkReference['type']): boolean => {
  const hasPortal = use(EntityLinkPortalContext);

  return hasPortal && referenceType !== 'route';
};
