'use client';

import { cx } from '@lobehub/ui';
import { ICON_SIZE } from '@northcx/const/iconSize';
import type { RenameLocalFileParams } from '@northcx/electron-client-ipc';
import { FileKindIcon } from '@northcx/shared-tool-ui/components';
import type { BuiltinInspectorProps } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import path from 'path-browserify-esm';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { highlightTextStyles, inspectorTextStyles, shinyTextStyles } from '@/styles';

import type { LocalRenameFileState } from '../../..';

const styles = stylex.create({ icon: { flexShrink: 0, marginInlineEnd: '4px' } });

export const RenameLocalFileInspector = memo<
  BuiltinInspectorProps<RenameLocalFileParams, LocalRenameFileState>
>(({ args, partialArgs, isArgumentsStreaming }) => {
  const { t } = useTranslation('plugin');

  const filePath = args?.path || partialArgs?.path || '';
  const newName = args?.newName || partialArgs?.newName || '';

  // Get the old filename from path
  const oldName = filePath ? path.basename(filePath) : '';

  return (
    <div
      className={cx(inspectorTextStyles.root, isArgumentsStreaming && shinyTextStyles.shinyText)}
    >
      {oldName && newName ? (
        <>
          {t('builtins.northcx-local-system.apiName.renameLocalFile')} {oldName} →{' '}
          <FileKindIcon
            className={stylex.props(styles.icon).className}
            filename={newName}
            size={ICON_SIZE.sm}
          />
          <span className={highlightTextStyles.primary}>{newName}</span>
        </>
      ) : (
        <span>{t('builtins.northcx-local-system.apiName.renameLocalFile')}</span>
      )}
    </div>
  );
});

RenameLocalFileInspector.displayName = 'RenameLocalFileInspector';
