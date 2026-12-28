import { AGENT_CHAT_URL } from '@northcx/const';
import { useCallback, useMemo } from 'react';

import { useActiveWorkspaceSlug } from '@/business/client/hooks/useActiveWorkspaceSlug';
import { useActiveLocation } from '@/hooks/useActiveLocation';
import { useActiveRouteParams } from '@/hooks/useActiveRouteParams';
import { useQueryRoute } from '@/hooks/useQueryRoute';
import { useAgentStore } from '@/store/agent';
import { useChatStore } from '@/store/chat';

import { buildPrefixedAgentRoutePath, parseAgentPathname } from '../../utils/agentPathname';

/** Opens a blank conversation with the assistant this sidebar belongs to. */
export const useStartTopicDraft = () => {
  const activeAgentId = useAgentStore((s) => s.activeAgentId);
  const { aid: routeAgentId } = useActiveRouteParams<{ aid?: string }>();
  const { pathname } = useActiveLocation();
  const agentRoute = useMemo(() => parseAgentPathname(pathname), [pathname]);
  const agentId = routeAgentId ?? agentRoute?.agentId ?? activeAgentId;
  const router = useQueryRoute();
  const activeWorkspaceSlug = useActiveWorkspaceSlug();

  const openDraft = useCallback(() => {
    if (!agentId) return;
    useChatStore.getState().switchTopic(null, { skipRefreshMessage: true });
    router.push(
      buildPrefixedAgentRoutePath(AGENT_CHAT_URL(agentId), agentRoute, activeWorkspaceSlug),
    );
  }, [agentId, router, agentRoute, activeWorkspaceSlug]);

  return { agentId, openDraft };
};
