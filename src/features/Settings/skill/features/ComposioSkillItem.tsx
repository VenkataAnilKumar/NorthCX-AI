'use client';

import { Avatar, confirmModal, cssVar, Icon } from '@lobehub/ui';
import { type ComposioAppType } from '@northcx/const';
import { RotateCcw, Unplug } from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';
import { usePermission } from '@/hooks/usePermission';
import { useToolStore } from '@/store/tool';
import { type ComposioServer } from '@/store/tool/slices/composioStore';
import { ComposioServerStatus, composioStoreSelectors } from '@/store/tool/slices/composioStore';

import { renderConnectorRowDescription } from './ConnectorRowFeedback';
import { isSettledByConnection, useConnectorManageGate } from './connectorRowState';
import { RowAddAction, RowMoreMenu } from './RowActions';
import SkillListRow from './SkillListRow';

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 15_000;

interface ComposioSkillItemProps {
  onSelect: () => void;
  server?: ComposioServer;
  serverType: ComposioAppType;
}

const ComposioSkillItem = memo<ComposioSkillItemProps>(({ serverType, server, onSelect }) => {
  const { t } = useTranslation('setting');
  const { allowed: canCreate, reason: createReason } = usePermission('create_content');
  const { allowed: canEdit, reason: editReason } = usePermission('edit_own_content');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isWaitingAuth, setIsWaitingAuth] = useState(false);

  const oauthWindowRef = useRef<Window | null>(null);
  const windowCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createComposioConnection = useToolStore((s) => s.createComposioConnection);
  const refreshComposioConnectionStatus = useToolStore((s) => s.refreshComposioConnectionStatus);
  const removeComposioConnection = useToolStore((s) => s.removeComposioConnection);
  const reauthorizeComposioConnection = useToolStore((s) => s.reauthorizeComposioConnection);
  const setServerError = useToolStore((s) => s.setComposioServerError);
  const actionError = useToolStore(composioStoreSelectors.getServerError(serverType.identifier));

  // Without the row-level gate a member's click hits a 403 and looks dead.
  const { access } = useConnectorManageGate(serverType.identifier);
  const canManage = access === 'allowed';
  const isRestricted = access === 'restricted';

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
    if (server?.status === ComposioServerStatus.ACTIVE && isWaitingAuth) {
      cleanup();
    }
  }, [server?.status, isWaitingAuth, cleanup]);

  const startFallbackPolling = useCallback(
    (identifier: string) => {
      if (pollIntervalRef.current) return;

      pollIntervalRef.current = setInterval(async () => {
        try {
          await refreshComposioConnectionStatus(identifier);
        } catch (error) {
          console.info('[Composio] Polling check (expected during auth):', error);
        }
      }, POLL_INTERVAL_MS);

      pollTimeoutRef.current = setTimeout(() => {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        setIsWaitingAuth(false);
        // The OAuth window is gone and the connection never became active:
        // say so on the row, the user may not have noticed the popup failed.
        const latest = composioStoreSelectors.getServerByIdentifier(identifier)(
          useToolStore.getState(),
        );
        if (latest?.status !== ComposioServerStatus.ACTIVE) {
          setServerError(identifier, { action: 'connect', code: 'AUTH_INCOMPLETE' });
        }
      }, POLL_TIMEOUT_MS);
    },
    [refreshComposioConnectionStatus, setServerError],
  );

  const startWindowMonitor = useCallback(
    (oauthWindow: Window, identifier: string) => {
      windowCheckIntervalRef.current = setInterval(async () => {
        try {
          if (oauthWindow.closed) {
            if (windowCheckIntervalRef.current) {
              clearInterval(windowCheckIntervalRef.current);
              windowCheckIntervalRef.current = null;
            }
            oauthWindowRef.current = null;
            startFallbackPolling(identifier);
          }
        } catch {
          console.info('[Composio] COOP blocked window.closed access, falling back to polling');
          if (windowCheckIntervalRef.current) {
            clearInterval(windowCheckIntervalRef.current);
            windowCheckIntervalRef.current = null;
          }
          startFallbackPolling(identifier);
        }
      }, 500);
    },
    [startFallbackPolling],
  );

  const openOAuthWindow = useCallback(
    (redirectUrl: string, identifier: string) => {
      cleanup();
      setIsWaitingAuth(true);

      const oauthWindow = window.open(redirectUrl, '_blank', 'width=600,height=700');
      if (oauthWindow) {
        oauthWindowRef.current = oauthWindow;
        startWindowMonitor(oauthWindow, identifier);
      } else {
        startFallbackPolling(identifier);
      }
    },
    [cleanup, startWindowMonitor, startFallbackPolling],
  );

  const handleConnect = async () => {
    if (!canCreate || !canEdit || !canManage) return;
    if (server) return;

    setIsConnecting(true);
    try {
      const newServer = await createComposioConnection({
        appSlug: serverType.appSlug,
        identifier: serverType.identifier,
        label: serverType.label,
      });

      if (newServer) {
        if (newServer.status === ComposioServerStatus.ACTIVE) {
          await refreshComposioConnectionStatus(newServer.identifier);
        } else if (newServer.redirectUrl) {
          openOAuthWindow(newServer.redirectUrl, newServer.identifier);
        }
      }
    } catch (error) {
      console.error('[Composio] Failed to connect server:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleReauthorize = async () => {
    if (!canCreate || !canEdit || !canManage || !server) return;
    setIsConnecting(true);
    try {
      const newServer = await reauthorizeComposioConnection(server.identifier);
      if (newServer?.redirectUrl) {
        openOAuthWindow(newServer.redirectUrl, newServer.identifier);
      }
    } catch (error) {
      console.error('[Composio] Failed to re-authorize server:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    if (!canEdit || !canManage) return;
    if (!server) return;
    confirmModal({
      cancelText: t('cancel', { ns: 'common' }),
      content: t('tools.northcxSkill.disconnectConfirm.desc', { name: serverType.label }),
      okButtonProps: { danger: true },
      okText: t('tools.northcxSkill.disconnect'),
      onOk: async () => {
        await removeComposioConnection(server.identifier);
      },
      title: t('tools.northcxSkill.disconnectConfirm.title', { name: serverType.label }),
    });
  };

  const isConnected = server?.status === ComposioServerStatus.ACTIVE;
  const description = renderConnectorRowDescription({
    askAdmin: isRestricted && !isConnected,
    error: actionError,
    name: serverType.label,
  });

  // A connection that became active (also through a later list revalidation,
  // e.g. after a slow OAuth) settles any earlier connect failure. A failed
  // remove leaves the row active on purpose, so its reason stays.
  const hasStaleConnectError = isSettledByConnection(isConnected, actionError);
  useEffect(() => {
    if (hasStaleConnectError) setServerError(serverType.identifier, undefined);
  }, [hasStaleConnectError, serverType.identifier, setServerError]);

  const isPending = server?.status === ComposioServerStatus.PENDING_AUTH;
  const isError = server?.status === ComposioServerStatus.ERROR;

  // Page row: `+` connects in place and a connected row gets the manage menu.
  // A restricted or stale (pending / errored) connection keeps its explicit
  // control, since a bare `+` would not say why the first try did not stick.
  const renderExtra = () => {
    if (isConnected)
      return (
        <RowMoreMenu
          items={[
            {
              danger: true,
              disabled: !canEdit || !canManage,
              icon: <Icon icon={Unplug} />,
              key: 'disconnect',
              label: t('tools.composio.disconnect', { defaultValue: 'Disconnect' }),
              onClick: handleDisconnect,
            },
          ]}
          onOpenDetail={onSelect}
        />
      );
    const needsAuth = isPending || isError;
    const action = t(needsAuth ? 'tools.composio.reauthorize' : 'connectorMarket.action.connect');
    return (
      <RowAddAction
        disabled={!canCreate || !canEdit || !canManage}
        icon={needsAuth ? RotateCcw : undefined}
        label={action}
        loading={isConnecting || isWaitingAuth}
        disabledReason={
          isRestricted
            ? t('tools.connectorFeedback.manageOnly')
            : !canCreate
              ? createReason
              : editReason
        }
        onClick={needsAuth ? handleReauthorize : handleConnect}
      />
    );
  };

  const renderIcon = () => {
    const { icon, label } = serverType;
    if (typeof icon === 'string') return <Avatar alt={label} avatar={icon} size={20} />;
    return <Icon fill={cssVar.colorText} icon={icon} size={ICON_SIZE.xl} />;
  };
  return (
    <SkillListRow
      description={description}
      extra={renderExtra()}
      icon={renderIcon}
      title={serverType.label}
      // Only connected connectors open the detail panel. When not active
      // (disconnected / pending / error) the row is inert and the only
      // affordance is the inline Connect / Re-authorize button — otherwise
      // clicking opens a blank detail panel that reads as a bug.
      summary={t(`tools.composio.servers.${serverType.identifier}.description`, {
        defaultValue: serverType.description,
      })}
      onClick={isConnected ? onSelect : undefined}
    />
  );
});

ComposioSkillItem.displayName = 'ComposioSkillItem';

export default ComposioSkillItem;
