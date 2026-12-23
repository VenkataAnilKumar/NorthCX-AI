'use client';

import { Segmented } from '@lobehub/ui';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { NORTHCX_BENCH_PATH } from '@/features/NorthCXBench/northcxBench';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';

export type EvalArea = 'agent' | 'bench';

/**
 * The switch between the two eval areas: "Agent Eval" tests the user's own
 * Agents on their own cases; "NorthCX Bench" compares models on NorthCX's
 * standard cases. Both live under `/eval`.
 */
const AreaSwitch = memo<{ active: EvalArea }>(({ active }) => {
  const { t } = useTranslation('eval');
  const navigate = useWorkspaceAwareNavigate();

  return (
    <Segmented
      size={'small'}
      value={active}
      options={[
        { label: t('northcxBench.switch.agent'), value: 'agent' },
        { label: t('northcxBench.switch.bench'), value: 'bench' },
      ]}
      onChange={(value) => navigate(value === 'bench' ? NORTHCX_BENCH_PATH : '/eval')}
    />
  );
});

AreaSwitch.displayName = 'EvalAreaSwitch';

export default AreaSwitch;
