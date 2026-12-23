'use client';

import { ICON_SIZE } from '@lobechat/const/iconSize';
import type { FileSearchResult } from '@lobechat/types';
import { Center, cx, Flexbox, Text, Tooltip } from '@lobehub/ui';
import { useTheme } from 'next-themes';
import { memo } from 'react';

import FileIcon from '@/components/FileIcon';

import { styles } from './style';

export interface FileItemProps extends FileSearchResult {
  index: number;
}

const FileItem = memo<FileItemProps>(({ fileId, fileName, relevanceScore }) => {
  const { resolvedTheme } = useTheme();
  const isDarkMode = resolvedTheme === 'dark';

  return (
    <Flexbox
      horizontal
      align={'center'}
      className={cx(styles.container, isDarkMode ? styles.containerDark : styles.containerLight)}
      gap={4}
      key={fileId}
    >
      <FileIcon fileName={fileName} size={ICON_SIZE.sm} />
      <Flexbox horizontal gap={12} justify={'space-between'} style={{ maxWidth: 200 }}>
        <Text ellipsis>{fileName}</Text>
        <Tooltip title={`Relevance: ${(relevanceScore * 100).toFixed(1)}%`}>
          <Center className={styles.badge}>{relevanceScore.toFixed(2)}</Center>
        </Tooltip>
      </Flexbox>
    </Flexbox>
  );
});

export default FileItem;
