'use client';

import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXTests, NorthCXTestStep, NorthCXTestSummary } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Heading, Hint, Pane } from '@/northcx/shared/Form';
import { agentName, formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { RunTests } from '@/northcx/shared/RunTests';
import { MODES, testTitle } from '@/northcx/shared/testing';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { useTest, useTestRun } from './data';
import { ResultDetails } from './SimulationRuns';
import { CUSTOMERS, describeChecks, standingOf } from './utils';

const styles = stylex.create({
  bubble: {
    alignSelf: 'flex-start',
    borderRadius: '14px',
    maxWidth: '78%',
    paddingBlock: '10px',
    paddingInline: '14px',
    fontSize: '15px',
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
    backgroundColor: cssVar.colorFillTertiary,
  },
  checks: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    margin: 0,
    paddingInlineStart: '18px',
    listStyleType: 'disc',
    fontSize: '14px',
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
  },
  person: { backgroundColor: 'var(--ncx-person-bg)' },
  speaker: { fontSize: '13px', fontWeight: 600, color: cssVar.colorTextSecondary },
  steps: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
});

export const Checks = ({ expect }: { expect: unknown }) => {
  const checks = describeChecks((expect ?? {}) as Record<string, unknown>);
  return checks.length === 0 ? (
    <Hint>Nothing is checked here.</Hint>
  ) : (
    <ul {...stylex.props(styles.checks)}>
      {checks.map((check) => (
        <li key={check}>{check}</li>
      ))}
    </ul>
  );
};

const wordsOf = (step: NorthCXTestStep) => {
  if ('say' in step) return { speaker: 'Customer', text: String(step.say) };
  if ('converse' in step)
    return {
      speaker: 'Simulated customer',
      text: `${CUSTOMERS[String(step.converse)] ?? String(step.converse)}\nWants: ${String(step.goal ?? 'Get help with an order.')}`,
    };
  if ('decide' in step)
    return {
      person: true,
      speaker: 'Your team',
      text: step.decide === 'approve' ? 'Approves the action' : 'Rejects the action',
    };
  return { speaker: 'Time passes', text: 'Nobody decides, and the approval runs out of time' };
};

export const Steps = ({ steps }: { steps: NorthCXTestStep[] }) => (
  <ol {...stylex.props(styles.steps)}>
    {steps.map((step, i) => {
      const { person, speaker, text } = wordsOf(step);
      return (
        // The steps of a saved test never move.
        <li key={i}>
          <Flexbox gap={6}>
            <span {...stylex.props(styles.speaker)}>
              Step {i + 1}. {speaker}
            </span>
            <span {...stylex.props(styles.bubble, person && styles.person)}>{text}</span>
            <Checks expect={step.expect} />
          </Flexbox>
        </li>
      );
    })}
  </ol>
);

/** The conversation a test plays, and what it checks. */
export const TestScript = memo<{ name: string }>(({ name }) => {
  const { data, error, mutate } = useTest(name);
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXTest'} />;
  const { description, expect, turns } = data.definition;

  return (
    <Pane>
      {description && <Hint>{description}</Hint>}
      <Steps steps={turns} />
      {describeChecks(expect).length > 0 && (
        <Flexbox gap={6}>
          <Heading>Over the whole conversation</Heading>
          <Checks expect={expect} />
        </Flexbox>
      )}
    </Pane>
  );
});

const LatestResult = memo<{ latest: NonNullable<NorthCXTestSummary['latest']>; name: string }>(
  ({ latest, name }) => {
    const { data } = useTestRun(latest.runId);
    const result = data?.results.find((item) => item.name === name);
    return (
      <>
        <Hint>
          {MODES[latest.mode].label}, {formatTime(latest.at)}
        </Hint>
        {result && <ResultDetails result={result} />}
      </>
    );
  },
);

interface TestPanelProps {
  all: NorthCXTests;
  name: string;
  onDeleted: () => void;
  onEdit: () => void;
  onRun: () => Promise<unknown>;
  summary?: NorthCXTestSummary;
}

export const TestPanel = memo<TestPanelProps>(
  ({ all, name, onDeleted, onEdit, onRun, summary }) => {
    const canRequire = useCan('scenarios:require');
    const canRun = useCan('simulations:run');
    const canWrite = useCan('scenarios:write');
    // The test beside this panel shows the loading and error states.
    const { data } = useTest(name);
    if (!data) return null;

    const { good, label } = standingOf(summary ?? {});
    const recorded = !!data.definition.model;
    const modes = all.modes.filter((mode) =>
      mode === 'scripted' ? recorded : !data.definition.scripted_only,
    );
    // NorthCX runs every test whose name holds the one asked for.
    const also = all.tests.filter((test) => test.name !== name && test.name.includes(name));

    const remove = () =>
      confirmModal({
        cancelText: 'Keep it',
        content: 'Results of past runs stay. This cannot be undone.',
        okButtonProps: { danger: true },
        okText: 'Delete the test',
        onOk: async () => {
          try {
            await api.deleteTest(name);
            onDeleted();
          } catch (e) {
            toast.error((e as Error).message);
          }
        },
        title: `Delete “${testTitle(data)}”?`,
      });

    return (
      <Flexbox gap={20}>
        <Flexbox gap={8}>
          <Heading>Latest result</Heading>
          <Verdict good={good}>{label}</Verdict>
          {summary?.latest && <LatestResult latest={summary.latest} name={name} />}
        </Flexbox>
        {canRun && (
          <Flexbox gap={12}>
            <Heading>Run this test</Heading>
            {modes.length > 0 ? (
              <>
                {also.length > 0 && (
                  <Hint>Also runs {also.map((test) => `“${testTitle(test)}”`).join(', ')}.</Hint>
                )}
                <RunTests
                  agent={data.definition.agent}
                  initialMode={modes[0]}
                  label={'Run it'}
                  modes={modes}
                  only={name}
                  onDone={onRun}
                />
              </>
            ) : (
              <Hint>
                This test has no recorded replies, and NorthCX has no AI model to run it with.
              </Hint>
            )}
          </Flexbox>
        )}
        <Facts>
          <Fact name={'Agent'} value={agentName(data.definition.agent)} />
          <Fact
            name={'Needed for a release'}
            value={data.required ? 'Yes, it has to pass' : 'No'}
          />
          {data.updatedBy && data.updatedAt && (
            <Fact
              name={'Last changed'}
              value={`${data.updatedBy}, ${formatTime(data.updatedAt)}`}
            />
          )}
        </Facts>
        {!data.editable ? (
          <Hint>This test comes from a file on the agent server, and is changed there.</Hint>
        ) : canWrite && (canRequire || !data.required) ? (
          <Flexbox horizontal gap={8}>
            <Button onClick={onEdit}>Change it</Button>
            <Button danger type={'text'} onClick={remove}>
              Delete
            </Button>
          </Flexbox>
        ) : (
          <Hint>Your access key cannot change this test.</Hint>
        )}
      </Flexbox>
    );
  },
);
