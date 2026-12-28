'use client';

import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXAutomationStep } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';

import { Fact, Facts } from '@/northcx/shared/Facts';
import { Hint } from '@/northcx/shared/Form';
import { Table } from '@/northcx/shared/Table';

import { describeStep, type Judged, kindName, readResult } from './utils';

const styles = stylex.create({
  agent: { borderInlineStartColor: 'var(--ncx-agent-solid)' },
  detail: {
    margin: 0,
    fontSize: '14px',
    lineHeight: 1.55,
    color: cssVar.colorTextSecondary,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  person: { borderInlineStartColor: 'var(--ncx-person-solid)' },
  step: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    borderInlineStartWidth: '3px',
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: cssVar.colorBorder,
    paddingInlineStart: '14px',
  },
  title: { margin: 0, fontSize: '15px', fontWeight: 600, lineHeight: 1.45 },
});

export const StepList = ({ children }: { children: ReactNode }) => (
  <ol {...stylex.props(styles.list)}>{children}</ol>
);

interface StepProps {
  /** What came of it, in a run. */
  children?: ReactNode;
  number: number;
  /** Only its kind, when how it was set up is not known. */
  step: NorthCXAutomationStep | string;
}

export const Step = ({ children, number, step }: StepProps) => {
  const { actor, detail, title } =
    typeof step === 'string'
      ? { actor: undefined, detail: undefined, title: kindName(step) }
      : describeStep(step);
  return (
    <li {...stylex.props(styles.step, actor && styles[actor])}>
      <h4 {...stylex.props(styles.title)}>
        {number}. {title}
      </h4>
      {detail && <p {...stylex.props(styles.detail)}>{detail}</p>}
      {children}
    </li>
  );
};

const Verdicts = ({ judged }: { judged: Judged[] }) => (
  <>
    <Table
      columns={['Is it so?', 'Yes', 'No', 'No verdict']}
      name={'What the AI judged'}
      rows={judged.map(({ failed, passed, text, unusable }) => ({
        key: text,
        values: [text, passed, failed, unusable],
      }))}
    />
    <Hint>An AI judged this. Nobody has compared its verdicts with a person’s.</Hint>
  </>
);

/** What a step handed on. */
export const Result = ({ output }: { output: string }) => {
  const { facts, judged, text } = readResult(output);
  return (
    <>
      {text && <p {...stylex.props(styles.detail)}>{text}</p>}
      {facts && (
        <Facts>
          {facts.map(({ name, value }) => (
            <Fact key={name} name={name} value={value} />
          ))}
        </Facts>
      )}
      {judged && <Verdicts judged={judged} />}
    </>
  );
};
