import { AccordionRoot, cssVar, Flexbox, Icon } from '@lobehub/ui';
import isEqual from 'fast-deep-equal';
import { LaptopIcon } from 'lucide-react';
import { memo, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type ExecutionStatusVisual,
  TOPIC_GROUP_VISUALS,
  TOPIC_STATUS_VISUALS,
} from '@/components/ExecutionStatus';
import { ICON_SIZE } from '@/const/iconSize';
import { useChatStore } from '@/store/chat';
import { operationSelectors } from '@/store/chat/selectors';
import { deviceSelectors, useDeviceStore } from '@/store/device';
import { useElectronStore } from '@/store/electron';
import { type ProjectTopicSubGroupMode } from '@/store/global/initialState';
import { useUserStore } from '@/store/user';
import { preferenceSelectors } from '@/store/user/selectors';
import { type ChatTopic, type GroupedTopic } from '@/types/topic';

import { formatTimeGroupId } from '../ByTimeMode/timeGroupTitle';
import TopicSubGroupItem, { renderSubGroupTopic, useSubGroupExpansion } from '../TopicSubGroupItem';
import { deviceCategoryKey, deviceDisplayName } from './deviceIdentity';
import {
  DEVICE_SUB_GROUP_PREFIX,
  groupProjectTopics,
  UNKNOWN_DEVICE_SUB_GROUP_ID,
} from './subGroups';

const STATUS_ICON: Record<string, ExecutionStatusVisual> = {
  ...TOPIC_STATUS_VISUALS,
  ...TOPIC_GROUP_VISUALS,
};

interface ProjectTopicListProps {
  /** The group's effective sub-group mode (a folder gets `byDevice` only across machines). */
  mode: ProjectTopicSubGroupMode;
  topics: ChatTopic[];
}

/**
 * Topics of one folder group, optionally sectioned by device, time
 * or status (picked from the group's "more" menu).
 */
const ProjectTopicList = memo<ProjectTopicListProps>((props) => {
  const { mode, topics } = props;
  const { t } = useTranslation('topic');
  const { t: tChat } = useTranslation('chat');
  const topicSortBy = useUserStore(preferenceSelectors.topicSortBy);
  const field = topicSortBy === 'createdAt' ? 'createdAt' : 'updatedAt';

  useDeviceStore((s) => s.useFetchDevices)(mode === 'byDevice');
  const devices = useDeviceStore(deviceSelectors.deviceList);
  const currentDeviceId = useElectronStore((s) => s.gatewayDeviceInfo?.deviceId);
  // A joined id string, not the Set itself: the selector must return something
  // comparable or every operation write would re-render the list.
  const runningIdsKey = useChatStore((s) => {
    if (mode !== 'byStatus') return '';
    const running = operationSelectors.visiblyRunningTopicIds(s);
    return topics
      .filter((topic) => running.has(topic.id))
      .map((topic) => topic.id)
      .join(',');
  });

  const groups = useMemo(
    () =>
      groupProjectTopics(topics, mode, {
        field,
        loadingTopicIds: runningIdsKey ? new Set(runningIdsKey.split(',')) : undefined,
      }),
    [topics, mode, field, runningIdsKey],
  );

  const getTitle = useCallback(
    (group: GroupedTopic) => {
      if (mode === 'byStatus') return t(`groupTitle.byStatus.${group.id}` as any);
      if (mode === 'byTime')
        return formatTimeGroupId(group.id) ?? t(`groupTitle.byTime.${group.id}` as any);
      if (group.id === UNKNOWN_DEVICE_SUB_GROUP_ID) return t('groupTitle.byDevice.unknown');

      return deviceDisplayName(group.id.slice(DEVICE_SUB_GROUP_PREFIX.length), devices);
    },
    [mode, t, devices],
  );

  // Device sections sharing a name — one machine under its personal and its
  // workspace identity — are told apart by their execution-environment category.
  const getTag = (group: GroupedTopic, title: string, titles: string[]) => {
    if (mode !== 'byDevice' || !group.id.startsWith(DEVICE_SUB_GROUP_PREFIX)) return;
    if (titles.filter((item) => item === title).length < 2) return;
    const key = deviceCategoryKey(
      group.id.slice(DEVICE_SUB_GROUP_PREFIX.length),
      devices,
      currentDeviceId,
    );
    return key && tChat(key);
  };

  const { expandedIds, onExpandedChange } = useSubGroupExpansion(groups);

  if (!groups) {
    return (
      <Flexbox gap={1} paddingBlock={1}>
        {topics.map((topic) => renderSubGroupTopic(topic))}
      </Flexbox>
    );
  }

  const titles = groups.map(getTitle);

  return (
    <AccordionRoot
      indicatorPlacement="inline"
      style={{ gap: 1, paddingBlock: 1 }}
      value={expandedIds}
      onValueChange={onExpandedChange}
    >
      {groups.map((group, index) => (
        <TopicSubGroupItem
          expanded={!!expandedIds?.includes(group.id)}
          group={group}
          key={group.id}
          tag={getTag(group, titles[index], titles)}
          title={titles[index]}
          icon={
            mode === 'byStatus' ? (
              STATUS_ICON[group.id] && (
                <Icon
                  color={STATUS_ICON[group.id].color}
                  icon={STATUS_ICON[group.id].icon}
                  size={{ size: ICON_SIZE.xs }}
                />
              )
            ) : mode === 'byDevice' ? (
              <Icon
                color={cssVar.colorTextTertiary}
                icon={LaptopIcon}
                size={{ size: ICON_SIZE.xs }}
              />
            ) : undefined
          }
        />
      ))}
    </AccordionRoot>
  );
}, isEqual);

ProjectTopicList.displayName = 'ProjectTopicList';

export default ProjectTopicList;
