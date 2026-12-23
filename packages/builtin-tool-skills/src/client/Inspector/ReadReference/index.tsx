'use client';

import { cx } from '@lobehub/ui';
import { type BuiltinInspectorProps } from '@northcx/types';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { highlightTextStyles, inspectorTextStyles, shinyTextStyles } from '@/styles';

import type { ReadReferenceParams, ReadReferenceState } from '../../../types';

export const ReadReferenceInspector = memo<
  BuiltinInspectorProps<ReadReferenceParams, ReadReferenceState>
>(({ args, partialArgs, isArgumentsStreaming, isLoading }) => {
  const { t } = useTranslation('plugin');

  const path = args?.path || partialArgs?.path || '';
  const resolvedPath = path;

  if (isArgumentsStreaming) {
    if (!path)
      return (
        <div className={inspectorTextStyles.root}>
          <span className={shinyTextStyles.shinyText}>
            {t('builtins.builtin-skills.apiName.readReference')}
          </span>
        </div>
      );

    return (
      <div className={inspectorTextStyles.root}>
        <span className={shinyTextStyles.shinyText}>
          {t('builtins.builtin-skills.apiName.readReference')}:
        </span>
        <span>{path}</span>
      </div>
    );
  }

  return (
    <div className={inspectorTextStyles.root}>
      <span className={inspectorTextStyles.root}>
        <span className={cx(isLoading && shinyTextStyles.shinyText)}>
          {t('builtins.builtin-skills.apiName.readReference')}:
        </span>
        <span className={highlightTextStyles.primary}>{resolvedPath}</span>
      </span>
    </div>
  );
});

ReadReferenceInspector.displayName = 'ReadReferenceInspector';
