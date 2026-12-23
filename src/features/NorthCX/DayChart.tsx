'use client';

import type { NorthCXDay } from '@lobechat/types';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type KeyboardEvent, memo, useState } from 'react';

import { axisTop, dayName } from './helpers/analytics';

const HEIGHT = 180;

const styles = stylex.create({
  at: (percent: number) => ({ insetBlockEnd: `${percent}%` }),
  axis: {
    position: 'relative',
    width: '40px',
    height: `${HEIGHT}px`,
    fontSize: '12px',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    color: cssVar.colorTextSecondary,
  },
  bar: {
    width: '100%',
    maxWidth: '24px',
    borderStartStartRadius: '4px',
    borderStartEndRadius: '4px',
    backgroundColor: 'var(--ncx-agent-solid)',
  },
  chart: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: '10px' },
  columns: {
    position: 'relative',
    display: 'flex',
    gap: '2px',
    alignItems: 'stretch',
    outlineOffset: '4px',
    height: `${HEIGHT}px`,
  },
  days: {
    display: 'flex',
    gridColumn: '2',
    justifyContent: 'space-between',
    paddingBlockStart: '6px',
    fontSize: '12px',
    color: cssVar.colorTextSecondary,
  },
  dim: { opacity: 0.45 },
  line: {
    pointerEvents: 'none',
    position: 'absolute',
    insetInline: 0,
    height: '1px',
    backgroundColor: cssVar.colorBorderSecondary,
  },
  slot: {
    position: 'relative',
    display: 'flex',
    flex: '1',
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: 0,
  },
  tall: (percent: number) => ({ height: `${percent}%` }),
  tick: { position: 'absolute', insetInlineEnd: 0, transform: 'translateY(50%)' },
  tip: {
    pointerEvents: 'none',
    position: 'absolute',
    zIndex: 1,
    insetBlockStart: 0,
    borderRadius: '8px',
    paddingBlock: '6px',
    paddingInline: '10px',
    fontSize: '13px',
    whiteSpace: 'nowrap',
    color: cssVar.colorText,
    backgroundColor: cssVar.colorBgElevated,
    boxShadow: cssVar.boxShadowSecondary,
  },
  tipLeft: { insetInlineEnd: 'calc(100% + 6px)' },
  tipRight: { insetInlineStart: 'calc(100% + 6px)' },
});

const count = (day: NorthCXDay) =>
  `${day.conversations} ${day.conversations === 1 ? 'conversation' : 'conversations'}`;

/** Conversations each day. The arrow keys move through the days, as the pointer does. */
export const DayChart = memo<{ days: NorthCXDay[] }>(({ days }) => {
  const [active, setActive] = useState<number>();
  const top = axisTop(Math.max(0, ...days.map((day) => day.conversations)));
  const shown = active === undefined ? undefined : days[active];

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive(Math.min(days.length - 1, Math.max(0, (active ?? days.length - 1) + step)));
  };

  return (
    <div {...stylex.props(styles.chart)}>
      <div aria-hidden {...stylex.props(styles.axis)}>
        {[0, top / 2, top].map((value) => (
          <span key={value} {...stylex.props(styles.tick, styles.at((value / top) * 100))}>
            {value.toLocaleString()}
          </span>
        ))}
      </div>
      <div
        aria-label={'Conversations each day'}
        aria-valuemax={days.length}
        aria-valuemin={1}
        aria-valuenow={(active ?? days.length - 1) + 1}
        aria-valuetext={shown && `${dayName(shown, 'long')}: ${count(shown)}`}
        role={'slider'}
        tabIndex={0}
        onBlur={() => setActive(undefined)}
        onFocus={() => setActive((current) => current ?? days.length - 1)}
        onKeyDown={onKeyDown}
        onPointerLeave={() => setActive(undefined)}
        {...stylex.props(styles.columns)}
      >
        {[0, 0.5, 1].map((part) => (
          <div key={part} {...stylex.props(styles.line, styles.at(part * 100))} />
        ))}
        {days.map((day, i) => (
          <div key={day.start} onPointerEnter={() => setActive(i)} {...stylex.props(styles.slot)}>
            <div
              {...stylex.props(
                styles.bar,
                styles.tall((day.conversations / top) * 100),
                shown && i !== active && styles.dim,
              )}
            />
            {i === active && (
              <div
                aria-hidden
                {...stylex.props(
                  styles.tip,
                  i < days.length / 2 ? styles.tipRight : styles.tipLeft,
                )}
              >
                <strong>{count(day)}</strong>
                <br />
                {dayName(day, 'long')}
              </div>
            )}
          </div>
        ))}
      </div>
      <div aria-hidden {...stylex.props(styles.days)}>
        <span>{dayName(days[0])}</span>
        <span>{dayName(days.at(-1)!)}</span>
      </div>
    </div>
  );
});
