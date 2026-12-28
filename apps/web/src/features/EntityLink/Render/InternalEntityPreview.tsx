'use client';

import { createStaticStyles, Flexbox, Freeze, Icon, Popover, Text } from '@lobehub/ui';
import { BotIcon, CheckSquareIcon, FileTextIcon } from 'lucide-react';
import { memo, type PropsWithChildren, useState } from 'react';
import { useTranslation } from 'react-i18next';

import Avatar from '@/components/Avatar';
import { ArticleSkeleton } from '@/components/Skeleton';
import { ICON_SIZE } from '@/const/iconSize';
import { densityVars } from '@/styles/densityVars';

import type { InternalLinkReference } from '../internalLink';
import { useEntityPreview } from './useEntityPreview';

const styles = createStaticStyles(({ css, cssVar }) => ({
  content: css`
    width: 320px;
    padding: ${densityVars.cardPadding};
  `,
  description: css`
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;

    line-height: 1.55;
    color: ${cssVar.colorTextSecondary};
  `,
  icon: css`
    display: grid;
    flex: none;
    place-items: center;

    width: 36px;
    height: 36px;
    border-radius: ${cssVar.borderRadiusLG};

    color: ${cssVar.colorTextSecondary};

    background: ${cssVar.colorFillTertiary};
  `,
  title: css`
    overflow: hidden;

    font-weight: 600;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  `,
  type: css`
    font-size: 12px;
    color: ${cssVar.colorTextTertiary};
  `,
}));

interface InternalEntityPreviewProps extends PropsWithChildren {
  fallbackTitle: string;
  reference: Exclude<InternalLinkReference, { type: 'route' }>;
}

export const InternalEntityPreview = memo<InternalEntityPreviewProps>(
  ({ children, fallbackTitle, reference }) => {
    const { t } = useTranslation('chat');
    const [open, setOpen] = useState(false);
    const {
      error,
      isHydrated,
      isValidating,
      preview: data,
      title,
    } = useEntityPreview(reference, open);
    // Skeleton only while nothing at all is known; a remembered preview paints
    // at once and the network confirms it behind it.
    const isLoading = !data && !error && (!isHydrated || isValidating);
    const icon =
      reference.type === 'agent'
        ? BotIcon
        : reference.type === 'task'
          ? CheckSquareIcon
          : FileTextIcon;
    const typeLabel = t(`internalLink.preview.${reference.type}`);

    const content = isLoading ? (
      <div className={styles.content}>
        <ArticleSkeleton avatar rows={2} />
      </div>
    ) : (
      <Flexbox className={styles.content} gap={12}>
        <Flexbox horizontal align="center" gap={12}>
          {reference.type === 'agent' && data?.avatar ? (
            <Avatar
              avatar={data.avatar}
              background={data.backgroundColor ?? undefined}
              shape="square"
              size={36}
            />
          ) : (
            <span className={styles.icon}>
              <Icon icon={icon} size={ICON_SIZE.lg} />
            </span>
          )}
          <Flexbox flex={1} gap={2} style={{ minWidth: 0 }}>
            <span className={styles.type}>{typeLabel}</span>
            <span className={styles.title}>{title || fallbackTitle}</span>
          </Flexbox>
        </Flexbox>
        {data?.description && (
          <Text className={styles.description} fontSize={13}>
            {data.description}
          </Text>
        )}
      </Flexbox>
    );

    return (
      <Popover
        // Keep the closing card as it was through the exit animation.
        content={<Freeze frozen={!open}>{content}</Freeze>}
        mouseEnterDelay={0.35}
        open={open}
        placement="top"
        styles={{ content: { borderRadius: 12, overflow: 'hidden', padding: 0 } }}
        trigger="hover"
        triggerProps={{ role: 'link' }}
        onOpenChange={setOpen}
      >
        {children}
      </Popover>
    );
  },
);

InternalEntityPreview.displayName = 'InternalEntityPreview';
