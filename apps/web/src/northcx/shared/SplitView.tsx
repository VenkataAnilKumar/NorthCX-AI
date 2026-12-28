'use client';

import { Button } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { ArrowLeftIcon, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { type Actor, ActorTile } from './actor';
import { formatAgo } from './format';

// Measured on the space beside the menu, which people can resize or hide.
const NARROW = '@container (max-width: 940px)';
const PHONE = '@container (max-width: 640px)';

const styles = stylex.create({
  back: {
    display: { default: 'none', [PHONE]: 'block' },
    order: -2,
    paddingBlockStart: '8px',
    paddingInline: '8px',
  },
  detail: {
    display: 'grid',
    gridTemplateColumns: { default: 'minmax(0, 1fr) 320px', [NARROW]: 'minmax(0, 1fr)' },
    gridTemplateRows: { default: 'minmax(0, 1fr)', [NARROW]: 'auto' },
    alignContent: { default: null, [NARROW]: 'start' },
    minHeight: 0,
    overflowY: { default: 'hidden', [NARROW]: 'auto' },
  },
  container: { display: 'flex', flex: '1', minHeight: 0, containerType: 'inline-size' },
  detailAlone: { gridTemplateColumns: 'minmax(0, 1fr)' },
  detailBehind: { display: { default: 'grid', [PHONE]: 'none' } },
  layout: {
    display: 'grid',
    flex: '1',
    gridTemplateColumns: { default: '330px minmax(0, 1fr)', [PHONE]: 'minmax(0, 1fr)' },
    gridTemplateRows: 'minmax(0, 1fr)',
    minHeight: 0,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    overflowY: 'auto',
    minHeight: 0,
    margin: 0,
    padding: '8px',
    listStyle: 'none',
  },
  listHeading: {
    margin: 0,
    paddingBlockStart: '16px',
    paddingBlockEnd: '4px',
    paddingInline: '20px',
    color: cssVar.colorTextSecondary,
    fontSize: '12px',
    fontWeight: 600,
  },
  note: {
    margin: 0,
    paddingBlock: '12px',
    paddingInline: '20px',
    fontSize: '13px',
    lineHeight: 1.5,
    color: cssVar.colorTextSecondary,
  },
  panel: {
    overflowY: { default: 'auto', [NARROW]: 'visible' },
    order: { default: null, [NARROW]: -1 },
    borderInlineStartWidth: { default: '1px', [NARROW]: 0 },
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: cssVar.colorBorderSecondary,
    borderBlockEndWidth: { default: 0, [NARROW]: '1px' },
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: cssVar.colorBorderSecondary,
    padding: '20px',
  },
  panelLast: {
    order: 1,
    borderBlockStartWidth: { default: 0, [NARROW]: '1px' },
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: cssVar.colorBorderSecondary,
    borderBlockEndWidth: 0,
  },
  queue: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderInlineEndWidth: '1px',
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: cssVar.colorBorderSecondary,
    backgroundColor: cssVar.colorBgContainerSecondary,
  },
  queueBehind: { display: { default: 'flex', [PHONE]: 'none' } },
  row: {
    cursor: 'pointer',
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
    boxSizing: 'border-box',
    width: '100%',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: '12px',
    padding: '12px',
    font: 'inherit',
    color: cssVar.colorText,
    textAlign: 'start',
    backgroundColor: { 'default': 'transparent', ':hover': cssVar.colorFillTertiary },
  },
  rowMeta: {
    display: 'block',
    marginBlockStart: '2px',
    fontSize: '13px',
    lineHeight: 1.45,
    color: cssVar.colorTextSecondary,
  },
  rowSelected: {
    borderColor: cssVar.colorBorder,
    backgroundColor: { 'default': cssVar.colorBgContainer, ':hover': cssVar.colorBgContainer },
  },
  rowText: { flex: '1', minWidth: 0 },
  rowTime: { flexShrink: 0, fontSize: '13px', color: cssVar.colorTextSecondary },
  rowTitle: {
    display: 'block',
    fontSize: '15px',
    fontWeight: 600,
    lineHeight: 1.35,
    overflowWrap: 'anywhere',
  },
  rowTop: { display: 'flex', gap: '8px', justifyContent: 'space-between' },
  tools: { padding: '12px' },
  talk: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: { default: 0, [NARROW]: '420px' },
  },
  talkHead: { paddingBlockStart: '14px', paddingInline: '20px' },
  title: { margin: 0, fontSize: '16px', fontWeight: 700 },
});

interface RowProps {
  actor: Actor;
  /** Seconds since 1970. */
  at?: number;
  children?: ReactNode;
  icon: LucideIcon;
  onSelect: () => void;
  selected: boolean;
  title: string;
}

export const Row = ({ actor, at, children, icon, onSelect, selected, title }: RowProps) => (
  <li>
    <button
      aria-current={selected}
      type={'button'}
      onClick={onSelect}
      {...stylex.props(styles.row, selected && styles.rowSelected)}
    >
      <ActorTile actor={actor} icon={icon} />
      <span {...stylex.props(styles.rowText)}>
        <span {...stylex.props(styles.rowTop)}>
          <span {...stylex.props(styles.rowTitle)}>{title}</span>
          {at !== undefined && <span {...stylex.props(styles.rowTime)}>{formatAgo(at)}</span>}
        </span>
        {children}
      </span>
    </button>
  </li>
);

export const RowMeta = ({ children }: { children: ReactNode }) => (
  <span {...stylex.props(styles.rowMeta)}>{children}</span>
);

export const Rows = ({ children }: { children: ReactNode }) => (
  <ul {...stylex.props(styles.list)}>{children}</ul>
);

/** The name of a part of the list, when it has more than one. */
export const ListHeading = ({ children }: { children: ReactNode }) => (
  <h2 {...stylex.props(styles.listHeading)}>{children}</h2>
);

/** Text under the list, such as what it leaves out. */
export const ListNote = ({ alert, children }: { alert?: boolean; children: ReactNode }) => (
  <p role={alert ? 'alert' : undefined} {...stylex.props(styles.note)}>
    {children}
  </p>
);

export const PageTitle = ({ children }: { children: ReactNode }) => (
  <h1 {...stylex.props(styles.title)}>{children}</h1>
);

interface SplitViewProps {
  /** The conversation, document or form. */
  children: ReactNode;
  /** The person opened an item themselves; a phone then shows it in place of the list. */
  chosen: boolean;
  /** Changes with the item shown. */
  itemKey?: string;
  list: ReactNode;
  listLabel: string;
  onBack: () => void;
  /** Without one, the item takes the whole width. */
  panel?: ReactNode;
  panelLabel: string;
  /** On a narrow screen, puts the panel under the item instead of above it. */
  panelLast?: boolean;
  title: string;
  /** Sits above the list and does not scroll with it. */
  tools: ReactNode;
}

/** A list, the item opened from it, and a panel about that item. */
export const SplitView = ({
  children,
  chosen,
  itemKey,
  list,
  listLabel,
  onBack,
  panel,
  panelLast,
  panelLabel,
  title,
  tools,
}: SplitViewProps) => (
  <div {...stylex.props(styles.container)}>
    <div {...stylex.props(styles.layout)}>
      <section aria-label={listLabel} {...stylex.props(styles.queue, chosen && styles.queueBehind)}>
        <div {...stylex.props(styles.tools)}>{tools}</div>
        {list}
      </section>
      {itemKey ? (
        <div
          key={itemKey}
          {...stylex.props(
            styles.detail,
            !panel && styles.detailAlone,
            !chosen && styles.detailBehind,
          )}
        >
          <div {...stylex.props(styles.back)}>
            <Button icon={ArrowLeftIcon} type={'text'} onClick={onBack}>
              Back to the list
            </Button>
          </div>
          <section {...stylex.props(styles.talk)}>
            <div {...stylex.props(styles.talkHead)}>
              <h2 {...stylex.props(styles.title)}>{title}</h2>
            </div>
            {children}
          </section>
          {panel && (
            <aside
              aria-label={panelLabel}
              {...stylex.props(styles.panel, panelLast && styles.panelLast)}
            >
              {panel}
            </aside>
          )}
        </div>
      ) : (
        <div />
      )}
    </div>
  </div>
);
