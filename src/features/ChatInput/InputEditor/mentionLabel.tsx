import { cssVar, Flexbox } from '@lobehub/ui';
import type { ReactNode } from 'react';

/** A menu row's name, with a quieter second part (role, description) after it. */
export const mentionLabel = (title: string, secondary?: string): ReactNode =>
  secondary ? (
    <Flexbox horizontal align={'center'} gap={8} style={{ minWidth: 0, overflow: 'hidden' }}>
      <span style={{ flex: 'none' }}>{title}</span>
      <span
        style={{
          color: cssVar.colorTextDescription,
          fontSize: 12,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {secondary}
      </span>
    </Flexbox>
  ) : (
    title
  );
