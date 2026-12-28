'use client';

import { Flexbox, Text } from '@lobehub/ui';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import WideScreenContainer from '@/features/WideScreenContainer';

import CreateTaskInlineEntry from './CreateTaskInlineEntry';

interface EmptyStateProps {
  /** When set, scopes task creation to this agent and locks the assignee. */
  agentId?: string;
}

const EmptyState = memo<EmptyStateProps>(({ agentId }) => {
  const { t } = useTranslation('chat');

  return (
    <WideScreenContainer
      fullWidth
      gap={32}
      paddingBlock={48}
      paddingInline={16}
      wrapperStyle={{ flex: 1, overflowY: 'auto' }}
    >
      <Flexbox align={'center'}>
        <Text as={'h1'} style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>
          {t('taskList.emptyHero.greeting')}
        </Text>
      </Flexbox>

      <CreateTaskInlineEntry agentId={agentId} lockAssignee={!!agentId} variant={'hero'} />
    </WideScreenContainer>
  );
});

EmptyState.displayName = 'AgentTasksEmptyState';

export default EmptyState;
