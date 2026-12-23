'use client';

import { ICON_SIZE } from '@lobechat/const/iconSize';
import { Icon } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import {
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileJson,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  type LucideIcon,
} from 'lucide-react';
import { memo } from 'react';

const EXTENSIONS: [LucideIcon, string][] = [
  [FileArchive, '7z bz2 gz rar tar tgz xz zip'],
  [FileAudio, 'aac flac m4a mp3 ogg opus wav'],
  [
    FileCode,
    'bash c cc cpp cs css go h html java js jsx kt less lua mjs php pl py rb rs scala scss sh sql swift ts tsx vue xml zsh',
  ],
  [FileImage, 'avif bmp gif heic heif ico jpeg jpg png svg tif tiff webp'],
  [FileJson, 'json json5 jsonc jsonl toml yaml yml'],
  [FileSpreadsheet, 'csv numbers ods tsv xls xlsx'],
  [FileText, 'doc docx log md mdx odt pages pdf ppt pptx rtf txt'],
  [FileVideo, 'avi m4v mkv mov mp4 webm'],
];

const ICON_BY_EXTENSION = new Map(
  EXTENSIONS.flatMap(([icon, extensions]) =>
    extensions.split(' ').map((extension) => [extension, icon] as const),
  ),
);

/** The line icon for a file name; a plain file for an extension it does not know. */
export const getFileKindIcon = (filename: string): LucideIcon =>
  ICON_BY_EXTENSION.get(filename.split('.').pop()!.toLowerCase()) ?? File;

interface FileKindIconProps {
  className?: string;
  filename: string;
  isDirectory?: boolean;
  size?: number;
}

/** A file or folder icon drawn in the app, so no picture is loaded from another host. */
export const FileKindIcon = memo<FileKindIconProps>(
  ({ className, filename, isDirectory, size = ICON_SIZE.md }) => (
    <Icon
      className={className}
      color={cssVar.colorTextSecondary}
      icon={isDirectory ? Folder : getFileKindIcon(filename)}
      size={size}
    />
  ),
);

FileKindIcon.displayName = 'FileKindIcon';
