'use client';

import { COMPOSIO_APP_TYPES, getNorthCXSkillProviderById } from '@northcx/const';
import { useCallback, useEffect, useRef, useState } from 'react';

import { isAuthorizedForScope } from '@/features/Settings/skill/features/connectorRowState';
import { useNorthCXSkillScope } from '@/features/Settings/skill/features/useNorthCXSkillScope';
import { useToolStore } from '@/store/tool';
import { composioStoreSelectors, northcxSkillStoreSelectors } from '@/store/tool/selectors';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';
import { useUserStore } from '@/store/user';
import { userProfileSelectors } from '@/store/user/selectors';

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 15_000;

interface UseSkillConnectOptions {
  identifier: string;
  serverName?: string;
  type: 'composio' | 'northcx';
}

export const useSkillConnect = ({ identifier, serverName, type }: UseSkillConnectOptions) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isWaitingAuth, setIsWaitingAuth] = useState(false);

  const oauthWindowRef = useRef<Window | null>(null);
  const windowCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // NorthCX skill hooks
  const checkNorthCXStatus = useToolStore((s) => s.checkNorthCXSkillStatus);
  const revokeNorthCXConnect = useToolStore((s) => s.revokeNorthCXSkill);
  const getAuthorizeUrl = useToolStore((s) => s.getNorthCXSkillAuthorizeUrl);
  const northcxServer = useToolStore(northcxSkillStoreSelectors.getServerByIdentifier(identifier));
  // A workspace's NorthCX Skill connection serves every member, so only its
  // admins may connect, replace or disconnect it; callers disable their
  // controls with `canManage` and this hook refuses on its own as well.
  const scope = useNorthCXSkillScope(
    type === 'northcx' ? northcxServer : undefined,
    serverName ?? identifier,
  );
  const canManage = type !== 'northcx' || scope.canManage;

  // Composio hooks
  const userId = useUserStore(userProfileSelectors.userId);
  const createComposioConnection = useToolStore((s) => s.createComposioConnection);
  const refreshComposioConnectionStatus = useToolStore((s) => s.refreshComposioConnectionStatus);
  const removeComposioConnection = useToolStore((s) => s.removeComposioConnection);
  const composioServer = useToolStore(composioStoreSelectors.getServerByIdentifier(identifier));

  const cleanup = useCallback(() => {
    if (windowCheckIntervalRef.current) {
      clearInterval(windowCheckIntervalRef.current);
      windowCheckIntervalRef.current = null;
    }
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
    oauthWindowRef.current = null;
    setIsWaitingAuth(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  useEffect(() => {
    // A NorthCX row borrowing a member's authorization is already connected;
    // replacing it is done once the reference is gone.
    const connected =
      type === 'northcx'
        ? isAuthorizedForScope(northcxServer)
        : composioServer?.status === ComposioServerStatus.ACTIVE;

    if (connected && isWaitingAuth) {
      cleanup();
    }
  }, [type, northcxServer, composioServer?.status, isWaitingAuth, cleanup]);

  // Listen for OAuth success message from popup window (for NorthCX skills)
  useEffect(() => {
    if (type !== 'northcx') return;

    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;

      if (
        event.data?.type === 'NORTHCX_SKILL_AUTH_SUCCESS' &&
        event.data?.provider === identifier
      ) {
        cleanup();
        await checkNorthCXStatus(identifier);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [type, identifier, cleanup, checkNorthCXStatus]);

  const startFallbackPolling = useCallback(
    (serverIdOrName: string) => {
      if (pollIntervalRef.current) return;

      pollIntervalRef.current = setInterval(async () => {
        try {
          if (type === 'northcx') {
            await checkNorthCXStatus(serverIdOrName);
          } else {
            await refreshComposioConnectionStatus(serverIdOrName);
          }
        } catch (error) {
          console.error('[SkillStore] Failed to check status:', error);
        }
      }, POLL_INTERVAL_MS);

      pollTimeoutRef.current = setTimeout(() => {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        setIsWaitingAuth(false);
      }, POLL_TIMEOUT_MS);
    },
    [type, checkNorthCXStatus, refreshComposioConnectionStatus],
  );

  const startWindowMonitor = useCallback(
    (oauthWindow: Window, serverIdOrName: string) => {
      windowCheckIntervalRef.current = setInterval(async () => {
        try {
          if (oauthWindow.closed) {
            if (windowCheckIntervalRef.current) {
              clearInterval(windowCheckIntervalRef.current);
              windowCheckIntervalRef.current = null;
            }
            oauthWindowRef.current = null;
            // Check status and then reset waiting state
            if (type === 'northcx') {
              await checkNorthCXStatus(serverIdOrName);
            } else {
              await refreshComposioConnectionStatus(serverIdOrName);
            }
            setIsWaitingAuth(false);
          }
        } catch {
          if (windowCheckIntervalRef.current) {
            clearInterval(windowCheckIntervalRef.current);
            windowCheckIntervalRef.current = null;
          }
          startFallbackPolling(serverIdOrName);
        }
      }, 500);
    },
    [type, checkNorthCXStatus, refreshComposioConnectionStatus, startFallbackPolling],
  );

  const openOAuthWindow = useCallback(
    (redirectUrl: string, serverIdOrName: string) => {
      cleanup();
      setIsWaitingAuth(true);

      const oauthWindow = window.open(redirectUrl, '_blank', 'width=600,height=700');
      if (oauthWindow) {
        oauthWindowRef.current = oauthWindow;
        startWindowMonitor(oauthWindow, serverIdOrName);
      } else {
        startFallbackPolling(serverIdOrName);
      }
    },
    [cleanup, startWindowMonitor, startFallbackPolling],
  );

  // Handle connect for NorthCX
  const handleNorthCXConnect = useCallback(async () => {
    if (!canManage) return;
    // A borrowed personal authorization is replaced by authorizing the
    // workspace itself; any other connected row has nothing to connect.
    if (northcxServer?.isConnected && !northcxServer.reference) return;

    setIsConnecting(true);
    try {
      const provider = getNorthCXSkillProviderById(identifier);
      if (!provider) return;

      // Skip redirectUri on desktop (app:// protocol) since the system browser can't navigate to it
      const redirectUri = window.location.protocol.startsWith('http')
        ? `${window.location.origin}/oauth/callback/success?provider=${encodeURIComponent(identifier)}`
        : undefined;
      const { authorizeUrl } = await getAuthorizeUrl(identifier, { redirectUri });
      openOAuthWindow(authorizeUrl, identifier);
    } catch (error) {
      console.error('[SkillStore] Failed to get authorize URL:', error);
    } finally {
      setIsConnecting(false);
    }
  }, [
    identifier,
    northcxServer?.isConnected,
    northcxServer?.reference,
    canManage,
    getAuthorizeUrl,
    openOAuthWindow,
  ]);

  // Handle connect for Composio
  const handleComposioConnect = useCallback(async () => {
    if (!userId) return;
    if (composioServer) return;

    const appType = COMPOSIO_APP_TYPES.find((t) => t.identifier === identifier);

    setIsConnecting(true);
    try {
      const newServer = await createComposioConnection({
        appSlug: appType?.appSlug ?? serverName ?? identifier,
        identifier,
        label: appType?.label ?? identifier,
      });

      if (newServer) {
        if (newServer.status === ComposioServerStatus.ACTIVE) {
          await refreshComposioConnectionStatus(newServer.identifier);
        } else if (newServer.redirectUrl) {
          openOAuthWindow(newServer.redirectUrl, newServer.identifier);
        }
      }
    } catch (error) {
      console.error('[SkillStore] Failed to connect server:', error);
    } finally {
      setIsConnecting(false);
    }
  }, [
    userId,
    serverName,
    composioServer,
    identifier,
    createComposioConnection,
    refreshComposioConnectionStatus,
    openOAuthWindow,
  ]);

  const handleConnect = type === 'northcx' ? handleNorthCXConnect : handleComposioConnect;

  const handleDisconnect = useCallback(async () => {
    if (type === 'northcx' && !canManage) return false;
    if (type === 'northcx' && northcxServer) {
      const provider = northcxServer.identifier;
      await revokeNorthCXConnect(provider);

      // The list is a replica view: `undefined` means "not loaded yet", which
      // reads the same as an empty list here (no row ⇒ not connected).
      const latestServer = (useToolStore.getState().northcxSkillServers ?? []).find(
        (server) => server.identifier === provider,
      );

      return latestServer?.status !== NorthCXSkillStatus.CONNECTED;
    } else if (type === 'composio' && composioServer) {
      const serverIdentifier = composioServer.identifier;
      await removeComposioConnection(serverIdentifier);

      const latestServer = useToolStore
        .getState()
        .composioServers.find((server) => server.identifier === serverIdentifier);

      return latestServer?.status !== ComposioServerStatus.ACTIVE;
    }

    return true;
  }, [
    type,
    canManage,
    northcxServer,
    composioServer,
    revokeNorthCXConnect,
    removeComposioConnection,
  ]);

  const isConnected =
    type === 'northcx'
      ? northcxServer?.status === NorthCXSkillStatus.CONNECTED
      : composioServer?.status === ComposioServerStatus.ACTIVE;

  return {
    canManage,
    handleConnect,
    handleDisconnect,
    isConnected,
    isConnecting: isConnecting || isWaitingAuth,
    manageReason: canManage ? undefined : scope.manageReason,
  };
};
