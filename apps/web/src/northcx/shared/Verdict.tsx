'use client';

import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  bad: { color: cssVar.colorErrorText },
  good: { color: cssVar.colorSuccessText },
  verdict: { margin: 0, fontSize: '15px', fontWeight: 600 },
});

/** A result in a word or two, green or red when it is good or bad. */
export const Verdict = ({ children, good }: { children: string; good?: boolean }) => (
  <p {...stylex.props(styles.verdict, good === true && styles.good, good === false && styles.bad)}>
    {children}
  </p>
);
