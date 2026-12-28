'use client';

import {
  Button,
  Center,
  confirmModal,
  controlHeight,
  // oxlint-disable-next-line stylex-migration/no-emotion-styles -- LiteTable body rows and title cells take no className
  createStaticStyles,
  Empty,
  Flexbox,
  Icon,
  Segmented,
  Tag,
  Text,
  toast,
} from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { TRASH_RETENTION_DAYS } from '@northcx/const';
import type {
  TrashCountByType,
  TrashItem,
  TrashResourceType,
  TrashVisibility,
} from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { useSize } from 'ahooks';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Trash2Icon } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { loadTrashPurgeNotice } from '@/business/client/loadTrashPurgeNotice';
import Avatar from '@/components/Avatar';
import LiteTable, { type LiteTableColumn } from '@/components/LiteTable';
import { ICON_SIZE } from '@/const/iconSize';
import { useIsMobile } from '@/hooks/useIsMobile';
import { usePermission } from '@/hooks/usePermission';
import type { TrashViewFilter } from '@/services/trash';
import { trashSelectors, useTrashStore } from '@/store/trash';
import { TrashEmptyScopeChangedError } from '@/store/trash/action';
import { useUserStore } from '@/store/user';
import { userProfileSelectors } from '@/store/user/selectors';
import { useInterfaceDensity } from '@/styles/density';
import { densityTokens } from '@/styles/density.stylex';

import DeletedByCell, { DELETED_BY_TEXT_INSET } from './DeletedByCell';
import { canEmptyTrashView, isScopeChangedError } from './emptyTrashView';
import { TRASH_TYPE_ICON, TRASH_TYPE_ORDER } from './typeMeta';

dayjs.extend(relativeTime);

/** Stable empties so the replicated views never trip the store's shallow equality. */
const TRASH_LIST_BREAKPOINT = 800;
const EMPTY_ITEMS: TrashItem[] = [];
const EMPTY_COUNTS: TrashCountByType = {};
const NAME_ICON_SIZE = 28;
const NAME_ICON_GAP = 10;

const CARD_LAYOUT_QUERY = `@container (max-width: ${TRASH_LIST_BREAKPOINT}px)`;

/**
 * Type chips on the small control height: with the track's 3px padding and
 * 1px border the whole Segmented is `controlHeight.middle` tall, level with
 * the side switch and the empty button beside it.
 * Loose only: in compact the global small-Segmented rule (20px chips, 28px
 * track) already lines up with the 28px button.
 */
const segmentedStyles = { item: { height: controlHeight.small } };

const styles = stylex.create({
  container: {
    overflow: 'hidden',
    // No top padding: the retention note above already owns the gap, so the card
    // inset only pushed the filters down off the table's own row baseline.
    paddingBlockEnd: densityTokens['--northcx-density-card-padding'],
    borderRadius: cssVar.borderRadius,
    backgroundColor: cssVar.colorBgContainer,
    backgroundImage: 'none',
  },
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: densityTokens['--northcx-density-content-gap'],
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlockEnd: densityTokens['--northcx-density-card-padding'],
  },
  muted: {
    color: cssVar.colorTextSecondary,
  },
  name: {
    width: '100%',
    minWidth: 0,
  },
  title: {
    overflow: 'hidden',
    fontWeight: 500,
    textOverflow: 'ellipsis',
    whiteSpace: { default: 'nowrap', [CARD_LAYOUT_QUERY]: 'normal' },
    display: { default: null, [CARD_LAYOUT_QUERY]: '-webkit-box' },
    WebkitBoxOrient: { default: null, [CARD_LAYOUT_QUERY]: 'vertical' },
    WebkitLineClamp: { default: null, [CARD_LAYOUT_QUERY]: '2' },
    overflowWrap: { default: null, [CARD_LAYOUT_QUERY]: 'anywhere' },
  },
});

const fallback = createStaticStyles(({ css }) => ({
  table: css`
    @container (max-width: ${TRASH_LIST_BREAKPOINT}px) {
      tbody tr {
        grid-template-columns: minmax(0, 1fr) auto;
      }

      td[data-list-slot='title'] {
        min-width: 0;
      }
    }
  `,
}));

interface TrashListProps {
  /** A workspace bin: split into its public and private sides. */
  isWorkspace?: boolean;
}

/** A column header that starts where its cells' text does, past a leading icon or avatar. */
const InsetTitle = ({ children, inset }: { children: string; inset: number }) => (
  <span style={{ paddingInlineStart: inset }}>{children}</span>
);

const TrashList = ({ isWorkspace = false }: TrashListProps) => {
  const { t } = useTranslation('setting');
  const { t: tc } = useTranslation('common');
  const mobile = useIsMobile();
  const compact = useInterfaceDensity() === 'compact';
  const containerRef = useRef<HTMLDivElement>(null);
  const containerSize = useSize(containerRef);
  const cardLayout = !!containerSize && containerSize.width <= TRASH_LIST_BREAKPOINT;

  const [
    activeType,
    loadingIds,
    setFilter,
    restore,
    purge,
    emptyTrash,
    loadMore,
    useFetchTrash,
    useFetchTrashCount,
  ] = useTrashStore((s) => [
    s.activeType,
    s.loadingIds,
    s.setFilter,
    s.restore,
    s.purge,
    s.emptyTrash,
    s.loadMore,
    s.useFetchTrash,
    s.useFetchTrashCount,
  ]);

  const visibility = useTrashStore(trashSelectors.activeVisibility(isWorkspace));
  const filter: TrashViewFilter = { resourceType: activeType, visibility };
  const countFilter = { visibility };

  // The public side lists every member's deletions: each row is managed by
  // whoever deleted it, and by owners and admins, who alone may empty it.
  const userId = useUserStore(userProfileSelectors.userId);
  const { allowed: isManager } = usePermission('manage_settings');
  const isPublicSide = visibility === 'public';
  const canManageItem = (item: TrashItem) =>
    !isPublicSide || isManager || (item.deletedByUserId ?? item.userId) === userId;

  // The active view's local-first page: first frame paints from storage.
  const list = useTrashStore(trashSelectors.currentList(filter));
  const isEmpty = useTrashStore(trashSelectors.isEmpty(filter));
  const counts = useTrashStore(trashSelectors.countByType(countFilter));
  const filterCount = useTrashStore(trashSelectors.filterCount(filter));
  const total = useTrashStore(trashSelectors.totalCount(countFilter));

  const { error, isValidating, revalidate } = useFetchTrash(true, filter);
  const countSync = useFetchTrashCount(true, countFilter);

  const countByType = counts || EMPTY_COUNTS;
  const items = list?.items || EMPTY_ITEMS;
  const nextCursor = list?.nextCursor ?? null;
  const isLoadingMore = !!list?.isLoadingMore;
  const isLoading = !isEmpty && items.length === 0 && isValidating;

  const canEmpty = canEmptyTrashView({
    countsSettled: !countSync.isValidating,
    filterCount,
    hasError: !!error || !!countSync.error,
    itemCount: items.length,
  });

  const typeLabel = (type: TrashResourceType) => t(`trash.type.${type}` as const);
  const emptyLabel = (view: TrashViewFilter) =>
    view.resourceType
      ? t('trash.actions.emptyType', { type: typeLabel(view.resourceType) })
      : t('trash.actions.empty');

  // A rejected call (network / server) must not end in a silent spinner stop:
  // the user has to know whether the row was restored or deleted.
  const reportFailure = () => toast.error(tc('operationFailed'));

  const handleRestore = async (item: TrashItem) => {
    let outcome: Awaited<ReturnType<typeof restore>>;
    try {
      outcome = await restore([item.id]);
    } catch {
      reportFailure();
      return;
    }
    const failure = outcome.failed[0];
    if (failure) {
      toast.error(t(`trash.restore.failed.${failure.code}`));
      return;
    }
    toast.success(t('trash.restore.success'));
  };

  const handlePurge = async (item: TrashItem) => {
    let notice: Awaited<ReturnType<typeof loadTrashPurgeNotice>>;
    try {
      notice = await loadTrashPurgeNotice({ isWorkspace, target: { items: [item] } });
    } catch {
      reportFailure();
      return;
    }
    confirmModal({
      cancelText: tc('cancel'),
      content: (
        <Flexbox gap={8}>
          <span>
            {t('trash.purgeConfirm.content', { title: item.title || t('trash.untitled') })}
          </span>
          {notice}
        </Flexbox>
      ),
      okButtonProps: { danger: true },
      okText: t('trash.actions.purge'),
      onOk: async () => {
        let outcome: Awaited<ReturnType<typeof purge>>;
        try {
          outcome = await purge([item.id]);
        } catch {
          reportFailure();
          return;
        }
        if (outcome.blocked.length > 0) {
          toast.warning(t('trash.purge.blocked', { count: outcome.blocked.length }));
          return;
        }
        toast.success(t('trash.purge.success'));
      },
      title: t('trash.purgeConfirm.title'),
    });
  };

  const handleEmpty = async () => {
    // Fixed for the whole sweep: switching the view while it runs never widens it.
    const view: TrashViewFilter = { ...filter };
    const count = filterCount ?? 0;
    let notice: Awaited<ReturnType<typeof loadTrashPurgeNotice>>;
    try {
      notice = await loadTrashPurgeNotice({ isWorkspace, target: { view } });
    } catch {
      reportFailure();
      return;
    }
    confirmModal({
      cancelText: tc('cancel'),
      content: (
        <Flexbox gap={8}>
          <span>{t('trash.emptyConfirm.content', { count })}</span>
          {view.resourceType && (
            <Text type={'secondary'}>
              {t('trash.emptyConfirm.scope', { type: typeLabel(view.resourceType) })}
            </Text>
          )}
          {notice}
        </Flexbox>
      ),
      okButtonProps: { danger: true },
      okText: emptyLabel(view),
      onOk: async () => {
        let blocked: number;
        try {
          ({ blocked } = await emptyTrash(view));
        } catch (error) {
          if (error instanceof TrashEmptyScopeChangedError || isScopeChangedError(error)) {
            toast.error(t('trash.emptyStopped.scopeChanged'));
          } else {
            reportFailure();
          }
          return;
        }
        if (blocked > 0) {
          toast.warning(t('trash.purge.blocked', { count: blocked }));
          return;
        }
        toast.success(t('trash.purge.success'));
      },
      title: view.resourceType
        ? t('trash.emptyConfirm.filteredTitle')
        : t('trash.emptyConfirm.title'),
    });
  };

  const expiresLabel = (expiresAt: Date) => {
    const days = dayjs(expiresAt).diff(dayjs(), 'day');
    return days < 1 ? t('trash.expiresIn.soon') : t('trash.expiresIn.days', { count: days });
  };

  const columns: LiteTableColumn<TrashItem>[] = [
    {
      key: 'name',
      listSlot: 'title',
      render: (item) => {
        const TypeIcon = TRASH_TYPE_ICON[item.resourceType];
        const avatar = item.meta?.avatar;
        const title = item.title || t('trash.untitled');
        return (
          <Flexbox
            horizontal
            align={'center'}
            className={stylex.props(styles.name).className}
            gap={NAME_ICON_GAP}
          >
            {avatar ? (
              <Avatar
                avatar={avatar}
                background={item.meta?.backgroundColor ?? undefined}
                size={NAME_ICON_SIZE}
                style={{ flexShrink: 0 }}
              />
            ) : (
              <Center
                height={NAME_ICON_SIZE}
                style={{ borderRadius: 6, flex: 'none', opacity: 0.7 }}
                width={NAME_ICON_SIZE}
              >
                <Icon icon={TypeIcon} size={ICON_SIZE.lg} />
              </Center>
            )}
            <Flexbox flex={1} style={{ minWidth: 0 }}>
              <Text
                as={'span'}
                className={stylex.props(styles.title).className}
                tabIndex={0}
                ellipsis={{
                  rows: cardLayout ? 2 : undefined,
                  tooltip: {
                    placement: 'topLeft',
                    standalone: true,
                    styles: {
                      content: { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
                      root: { maxWidth: 'min(420px, calc(100vw - 32px))' },
                    },
                    title,
                  },
                  tooltipWhenOverflow: true,
                }}
              >
                {title}
              </Text>
              {!!item.meta?.childCount && (
                <Text fontSize={12} type={'secondary'}>
                  {t('trash.meta.children', { count: item.meta.childCount })}
                </Text>
              )}
            </Flexbox>
          </Flexbox>
        );
      },
      title: (
        <InsetTitle inset={NAME_ICON_SIZE + NAME_ICON_GAP}>{t('trash.columns.name')}</InsetTitle>
      ),
      width: 'clamp(320px, 36cqw, 420px)',
    },
    {
      key: 'type',
      render: (item) => <Tag>{typeLabel(item.resourceType)}</Tag>,
      title: t('trash.columns.type'),
    },
    {
      key: 'deletedAt',
      render: (item) => (
        <span
          {...stylex.props(styles.muted)}
          title={dayjs(item.deletedAt).format('YYYY-MM-DD HH:mm')}
        >
          {dayjs(item.deletedAt).fromNow()}
        </span>
      ),
      title: t('trash.columns.deletedAt'),
    },
    ...(isPublicSide
      ? [
          {
            key: 'deletedBy',
            listLabel: t('trash.columns.deletedBy'),
            render: (item: TrashItem) => <DeletedByCell userId={item.deletedByUserId} />,
            title: (
              <InsetTitle inset={DELETED_BY_TEXT_INSET}>{t('trash.columns.deletedBy')}</InsetTitle>
            ),
          },
        ]
      : []),
    {
      key: 'expiresAt',
      render: (item) => <span {...stylex.props(styles.muted)}>{expiresLabel(item.expiresAt)}</span>,
      title: t('trash.columns.expiresIn'),
    },
    {
      key: 'actions',
      listSlot: 'actions',
      render: (item) => {
        if (!canManageItem(item)) return null;
        const busy = loadingIds.includes(item.id);
        return (
          <Flexbox horizontal gap={4} onClick={(e) => e.stopPropagation()}>
            <Button loading={busy} size={'small'} onClick={() => handleRestore(item)}>
              {t('trash.actions.restore')}
            </Button>
            <Button
              danger
              disabled={busy}
              size={'small'}
              variant={'ghost'}
              onClick={() => void handlePurge(item)}
            >
              {t('trash.actions.purge')}
            </Button>
          </Flexbox>
        );
      },
      title: '',
      width: 200,
    },
  ];

  const typeOptions = [
    { label: `${t('trash.filter.all')}${total ? ` · ${total}` : ''}`, value: 'all' },
    // The selected type stays listed at zero, so the active filter is always visible.
    ...TRASH_TYPE_ORDER.filter((type) => countByType[type] || type === activeType).map((type) => ({
      label: `${typeLabel(type)} · ${countByType[type] ?? 0}`,
      value: type,
    })),
  ];

  const emptyDescription = () => {
    if (activeType) return t('trash.emptyType.desc', { type: typeLabel(activeType) });
    return t('trash.empty.desc', { days: TRASH_RETENTION_DAYS });
  };

  return (
    <div {...stylex.props(styles.container)} ref={containerRef}>
      <div {...stylex.props(styles.header)}>
        <Flexbox horizontal align={'center'} gap={8} style={{ flexWrap: 'wrap', minWidth: 0 }}>
          {visibility && (
            <Segmented
              size={'small'}
              styles={compact ? undefined : segmentedStyles}
              value={visibility}
              options={[
                { label: t('trash.side.public'), value: 'public' },
                { label: t('trash.side.private'), value: 'private' },
              ]}
              onChange={(value) =>
                // Each side has its own types, so the type filter starts over.
                setFilter({ visibility: value as TrashVisibility })
              }
            />
          )}
          <Segmented
            options={typeOptions}
            size={'small'}
            style={{ flexWrap: 'wrap', maxWidth: '100%' }}
            styles={compact ? undefined : segmentedStyles}
            value={activeType ?? 'all'}
            onChange={(value) =>
              setFilter({
                resourceType: value === 'all' ? undefined : (value as TrashResourceType),
                visibility,
              })
            }
          />
        </Flexbox>
        {(!isPublicSide || isManager) && (
          <Button
            danger
            disabled={!canEmpty}
            icon={Trash2Icon}
            size={mobile ? 'small' : undefined}
            onClick={() => void handleEmpty()}
          >
            {emptyLabel(filter)}
          </Button>
        )}
      </div>
      <LiteTable
        className={fallback.table}
        columns={columns}
        dataSource={items}
        listBreakpoint={TRASH_LIST_BREAKPOINT}
        loading={isLoading}
        rowKey={(item) => item.id}
        tableLayout={'fixed'}
        emptyText={
          <Center height={240} width={'100%'}>
            {error ? (
              <Empty
                description={t('trash.loadFailed.desc')}
                title={t('trash.loadFailed.title')}
                action={
                  <Button loading={isValidating} size={'small'} onClick={() => revalidate()}>
                    {tc('retry')}
                  </Button>
                }
              />
            ) : (
              <Empty
                description={emptyDescription()}
                title={activeType ? undefined : t('trash.empty.title')}
              />
            )}
          </Center>
        }
      />
      {nextCursor && (
        <Center style={{ paddingBlockStart: 12 }}>
          <Button
            loading={isLoadingMore}
            size={'small'}
            variant={'ghost'}
            onClick={() => loadMore(filter).catch(reportFailure)}
          >
            {t('trash.actions.loadMore')}
          </Button>
        </Center>
      )}
    </div>
  );
};

export default TrashList;
