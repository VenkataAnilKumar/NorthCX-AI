import { FileKindIcon } from '@lobechat/shared-tool-ui/components';
import { FileTypeIcon } from '@lobehub/ui';
import React, { memo } from 'react';

import { mimeTypeMap } from './config';

interface FileListProps {
  fileName: string;
  fileType?: string;
  isDirectory?: boolean;
  size?: number;
}

const FileIcon = memo<FileListProps>(({ fileName, size, isDirectory }) => {
  if (isDirectory) return <FileKindIcon isDirectory filename={fileName} size={size} />;

  if (Object.keys(mimeTypeMap).some((key) => fileName?.toLowerCase().endsWith(`.${key}`))) {
    const ext = fileName.split('.').pop()?.toLowerCase() as string;

    return (
      <FileTypeIcon
        color={mimeTypeMap[ext]}
        filetype={ext?.toUpperCase()}
        size={size}
        type={'file'}
      />
    );
  }

  return <FileKindIcon filename={fileName || ''} size={size} />;
});

export default FileIcon;
