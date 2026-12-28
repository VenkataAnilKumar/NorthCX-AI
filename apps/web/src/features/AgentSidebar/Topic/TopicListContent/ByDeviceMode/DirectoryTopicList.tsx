import { AccordionRoot, cssVar, Flexbox, Icon } from '@lobehub/ui';
import isEqual from 'fast-deep-equal';
import { FolderClosedIcon, FolderXIcon } from 'lucide-react';
import { memo, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';
import { type ChatTopic } from '@/types/topic';

import TopicSubGroupItem, { renderSubGroupTopic, useSubGroupExpansion } from '../TopicSubGroupItem';
import { useStartTopicDraft } from '../useStartTopicDraft';
import {
  type DirectorySection,
  directorySectionTitle,
  groupTopicsByDirectory,
  NO_DIRECTORY_SECTION_ID,
} from './directorySections';
import { useAgentFixedDeviceId } from './useAgentFixedDeviceId';
import { useStartTopicOnDevicePath } from './useStartTopicOnDevicePath';

interface DirectoryTopicListProps {
  topics: ChatTopic[];
}

/**
 * The second level of an agent's by-device grouping: one device's topics,
 * sectioned by the directory they work in.
 */
const DirectoryTopicList = memo<DirectoryTopicListProps>(({ topics }) => {
  const { t } = useTranslation('topic');
  const sections = useMemo(() => groupTopicsByDirectory(topics), [topics]);
  const { expandedIds, onExpandedChange } = useSubGroupExpansion(sections);

  const { agentId, openDraft } = useStartTopicDraft();
  const fixedDeviceId = useAgentFixedDeviceId(agentId);
  // A folder starts a topic on the device it ran on, in that folder — unless the agent is fixed to another device, or the folder has nowhere it
  // may be saved for this agent.
  const { t: tSetting } = useTranslation('setting');
  const { getAvailability, startOnDevicePath } = useStartTopicOnDevicePath({
    agentId,
    openDraft,
  });
  const pathStartAvailability = (section: DirectorySection) =>
    !!agentId &&
    !!section.path &&
    !!section.deviceId &&
    (fixedDeviceId === undefined || fixedDeviceId === section.deviceId)
      ? getAvailability(section.deviceId)
      : 'unavailable';
  const handleStartSection = useCallback(
    (sectionId: string) => {
      const section = sections?.find((item) => item.id === sectionId);
      if (!section?.deviceId || !section.path) return;
      void startOnDevicePath(section.deviceId, section.path);
    },
    [sections, startOnDevicePath],
  );

  if (!sections) {
    return (
      <Flexbox gap={1} paddingBlock={1}>
        {topics.map((topic) => renderSubGroupTopic(topic))}
      </Flexbox>
    );
  }

  const titles = sections.map((section) =>
    directorySectionTitle(section, t('groupTitle.byProject.noProject')),
  );

  return (
    <AccordionRoot
      indicatorPlacement="inline"
      style={{ gap: 1, paddingBlock: 1 }}
      value={expandedIds}
      onValueChange={onExpandedChange}
    >
      {sections.map((section, index) => {
        const duplicated = titles.filter((title) => title === titles[index]).length > 1;
        const pathStart = pathStartAvailability(section);

        return (
          <TopicSubGroupItem
            expanded={!!expandedIds?.includes(section.id)}
            group={section}
            key={section.id}
            tag={duplicated ? section.path : undefined}
            title={titles[index]}
            icon={
              <Icon
                color={cssVar.colorTextTertiary}
                icon={section.id === NO_DIRECTORY_SECTION_ID ? FolderXIcon : FolderClosedIcon}
                size={{ size: ICON_SIZE.xs }}
              />
            }
            startDisabledReason={
              pathStart === 'noEditAccess' ? tSetting('permission.accessTag.useOnlyTip') : undefined
            }
            onStartSection={pathStart === 'unavailable' ? undefined : handleStartSection}
          />
        );
      })}
    </AccordionRoot>
  );
}, isEqual);

DirectoryTopicList.displayName = 'DeviceDirectoryTopicList';

export default DirectoryTopicList;
