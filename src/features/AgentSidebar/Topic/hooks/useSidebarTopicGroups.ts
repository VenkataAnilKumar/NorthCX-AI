import isEqual from 'fast-deep-equal';
import { useMemo } from 'react';

import { mergeChannelRunTopicsIntoTimeGroups } from '@/features/ChannelRunTopics/mergeIntoTopicList';
import { useLocalMachineDeviceIds } from '@/hooks/useLocalMachineDeviceIds';
import { useChatStore } from '@/store/chat';
import { topicSelectors } from '@/store/chat/selectors';
import { useGlobalStore } from '@/store/global';
import { systemStatusSelectors } from '@/store/global/selectors';
import { useUserStore } from '@/store/user';
import { preferenceSelectors } from '@/store/user/selectors';

import { useAgentTopicGroupMode } from './useAgentTopicGroupMode';
import { useSidebarChannelRunTopics } from './useSidebarChannelRunTopics';

/**
 * The sidebar's top-level topic groups. The accordion and its expand/collapse-all toggle read the same groups, so their ids always match.
 * In time mode with the 「Channel」 source picked, the Agent's Channel runs sit
 * in the time groups among its own topics.
 */
export const useSidebarTopicGroups = () => {
  const topicPageSize = useGlobalStore(systemStatusSelectors.topicPageSize);
  const topicSortBy = useUserStore(preferenceSelectors.topicSortBy);
  const topicIncludeCompleted = useUserStore(preferenceSelectors.topicIncludeCompleted);
  const { topicGroupMode } = useAgentTopicGroupMode();

  const localDeviceIds = useLocalMachineDeviceIds();
  const groupSelector = useMemo(
    () =>
      topicSelectors.groupedTopicsForSidebar(
        topicPageSize,
        topicSortBy,
        topicGroupMode,
        topicIncludeCompleted,
        localDeviceIds,
      ),
    [topicPageSize, topicSortBy, topicGroupMode, topicIncludeCompleted, localDeviceIds],
  );
  const agentGroups = useChatStore(groupSelector, isEqual);

  const { placement, topics: channelRunTopics } = useSidebarChannelRunTopics();
  const groups = useMemo(
    () =>
      placement === 'inline' && topicGroupMode === 'byTime'
        ? mergeChannelRunTopicsIntoTimeGroups(agentGroups, channelRunTopics, topicSortBy)
        : agentGroups,
    [agentGroups, channelRunTopics, placement, topicGroupMode, topicSortBy],
  );

  return { groups, topicGroupMode };
};
