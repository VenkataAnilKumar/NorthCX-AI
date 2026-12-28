'use client';

import { Button, Empty, Flexbox } from '@lobehub/ui';
import { ScrollTextIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';

/** Shown when a learned-rules page is opened by its address while learning is off. */
const LearningOff = () => {
  const { t } = useTranslation('memory');
  const navigate = useWorkspaceAwareNavigate();
  return (
    <Flexbox align={'center'} flex={1} justify={'center'}>
      <Empty
        description={t('rules.off.description')}
        icon={ScrollTextIcon}
        title={t('rules.off.title')}
      >
        <Button onClick={() => navigate('/')}>{t('rules.off.action')}</Button>
      </Empty>
    </Flexbox>
  );
};

export default LearningOff;
