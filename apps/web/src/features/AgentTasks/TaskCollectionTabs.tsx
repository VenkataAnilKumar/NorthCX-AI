import { TabsIndicator, TabsList, TabsRoot, TabsTab } from '@lobehub/ui';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import type { TaskCollection } from './shared/taskCollection';

const TAB_LABEL_KEYS = {
  mine: 'taskList.mine.title',
  scheduled: 'tab.scheduled',
  tasks: 'tab.tasks',
} as const satisfies Record<TaskCollection, string>;

const TABS: readonly TaskCollection[] = ['tasks', 'scheduled'];
/** A workspace's global page leads with "My tasks", its landing tab. */
const TABS_WITH_MINE: readonly TaskCollection[] = ['mine', ...TABS];

interface TaskCollectionTabsProps {
  onChange: (collection: TaskCollection) => void;
  /** Offers "My tasks" and names the ordinary list "All tasks" (workspace global page). */
  showMine?: boolean;
  value: TaskCollection;
}

export const TaskCollectionTabs = memo<TaskCollectionTabsProps>(({ onChange, showMine, value }) => {
  const { t } = useTranslation('chat');

  return (
    <TabsRoot
      size={'small'}
      value={value}
      variant={'square'}
      onValueChange={(next) => onChange(next as TaskCollection)}
    >
      <TabsList aria-label={t('tab.tasks')}>
        <TabsIndicator />
        {(showMine ? TABS_WITH_MINE : TABS).map((tab) => (
          <TabsTab key={tab} value={tab}>
            {t(showMine && tab === 'tasks' ? 'taskList.all' : TAB_LABEL_KEYS[tab])}
          </TabsTab>
        ))}
      </TabsList>
    </TabsRoot>
  );
});

TaskCollectionTabs.displayName = 'TaskCollectionTabs';
