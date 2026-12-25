import type { DropdownItem } from '@lobehub/ui';
import { Icon } from '@lobehub/ui';
import { LucideCheck } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useUserStore } from '@/store/user';
import { preferenceSelectors } from '@/store/user/selectors';
import type { TopicSortBy } from '@/types/topic';

import { useAgentTopicGroupMode } from './hooks/useAgentTopicGroupMode';
import { useOnlyMineFilterItem } from './useOnlyMineFilterItem';
import { useSourceFilterItem } from './useSourceFilterItem';

export const useTopicFilterDropdownMenu = (): (() => DropdownItem[]) => {
  const { t } = useTranslation('topic');
  const { topicGroupMode, updateTopicGroupMode } = useAgentTopicGroupMode();
  const onlyMineItem = useOnlyMineFilterItem();
  const sourceFilterItem = useSourceFilterItem();

  const [topicSortBy, topicIncludeCompleted, updatePreference] = useUserStore((s) => [
    preferenceSelectors.topicSortBy(s),
    preferenceSelectors.topicIncludeCompleted(s),
    s.updatePreference,
  ]);

  return useCallback(() => {
    const groupModes = ['byStatus', 'byTime', 'byProject', 'byDevice', 'flat'] as const;
    const sortByOptions: TopicSortBy[] = ['createdAt', 'updatedAt'];

    return [
      {
        children: groupModes.map((mode) => ({
          icon: topicGroupMode === mode ? <Icon icon={LucideCheck} /> : <div />,
          key: `group-${mode}`,
          label: t(`filter.groupMode.${mode}`),
          onClick: () => {
            void updateTopicGroupMode(mode);
          },
        })),
        key: 'organize',
        label: t('filter.organize'),
        type: 'group' as const,
      },
      { type: 'divider' as const },
      {
        children: sortByOptions.map((option) => ({
          icon: topicSortBy === option ? <Icon icon={LucideCheck} /> : <div />,
          key: `sort-${option}`,
          label: t(`filter.sortBy.${option}`),
          onClick: () => {
            updatePreference({ topicSortBy: option });
          },
        })),
        key: 'sort',
        label: t('filter.sort'),
        type: 'group' as const,
      },
      { type: 'divider' as const },
      {
        children: [
          sourceFilterItem(),
          {
            icon: topicIncludeCompleted ? <Icon icon={LucideCheck} /> : <div />,
            key: 'showCompleted',
            label: t('filter.showCompleted'),
            onClick: () => {
              updatePreference({ topicIncludeCompleted: !topicIncludeCompleted });
            },
          },
          ...(onlyMineItem ? [onlyMineItem] : []),
        ],
        key: 'filter',
        label: t('filter.filter'),
        type: 'group' as const,
      },
    ];
  }, [
    topicGroupMode,
    topicSortBy,
    topicIncludeCompleted,
    onlyMineItem,
    updatePreference,
    updateTopicGroupMode,
    sourceFilterItem,
    t,
  ]);
};
