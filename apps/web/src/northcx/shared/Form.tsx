'use client';

import { confirmModal } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type ReactNode, useEffect, useRef } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router';

const styles = stylex.create({
  error: { margin: 0, fontSize: '14px', color: cssVar.colorErrorText },
  field: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
  heading: { margin: 0, fontSize: '15px', fontWeight: 600 },
  label: { fontSize: '14px', fontWeight: 500 },
  pane: {
    display: 'flex',
    flex: '1',
    flexDirection: 'column',
    gap: '20px',
    overflowY: 'auto',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '760px',
    minHeight: 0,
    paddingBlockStart: '12px',
    paddingBlockEnd: '40px',
    paddingInline: '20px',
  },
  text: { margin: 0, fontSize: '14px', lineHeight: 1.55, color: cssVar.colorTextSecondary },
});

/** What fills the space beside the list when that is a form or a page rather than an item. */
export const Pane = ({ children }: { children: ReactNode }) => (
  <div {...stylex.props(styles.pane)}>{children}</div>
);

export const Heading = ({ children }: { children: ReactNode }) => (
  <h3 {...stylex.props(styles.heading)}>{children}</h3>
);

export const Hint = ({ children }: { children: ReactNode }) => (
  <p {...stylex.props(styles.text)}>{children}</p>
);

export const FormError = ({ children }: { children?: ReactNode }) =>
  children ? (
    <p role={'alert'} {...stylex.props(styles.error)}>
      {children}
    </p>
  ) : null;

interface FieldProps {
  children: ReactNode;
  hint?: ReactNode;
  label: string;
}

/** A control with its name above it. */
export const Field = ({ children, hint, label }: FieldProps) => (
  <div {...stylex.props(styles.field)}>
    <label {...stylex.props(styles.field)}>
      <span {...stylex.props(styles.label)}>{label}</span>
      {children}
    </label>
    {hint && <Hint>{hint}</Hint>}
  </div>
);

export const confirmDiscard = (onOk: () => void, onCancel?: () => void) =>
  confirmModal({
    cancelText: 'Keep writing',
    content: 'What you wrote has not been saved.',
    okButtonProps: { danger: true },
    okText: 'Discard it',
    onCancel,
    onOk,
    title: 'Discard your changes?',
  });

/**
 * Asks before unsaved text is lost, whether by opening something else or by
 * closing the page. Call what it returns once the text is saved.
 */
export const useLeaveGuard = (dirty: boolean) => {
  const released = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation: from, nextLocation: to }) =>
      dirty &&
      !released.current &&
      // Clicking the item that is already open loses nothing.
      (from.pathname !== to.pathname || from.search !== to.search),
  );
  const { proceed, reset, state } = blocker;

  useEffect(() => {
    if (state === 'blocked') confirmDiscard(proceed!, reset);
    // Only entering the state asks; the two functions change on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  useBeforeUnload((event) => {
    if (dirty && !released.current) event.preventDefault();
  });

  return () => {
    released.current = true;
  };
};
