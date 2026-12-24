'use client';

import { Button, Flexbox, Input, toast } from '@lobehub/ui';
import type { NorthCXAutomationRun } from '@northcx/types';
import { memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCan, useNorthCXStatus } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { Result, Step, StepList } from './AutomationSteps';
import { useAutomation, useAutomationRun } from './data';
import { hasResult, inOurWords, RUN_STATUS, startedBy } from './utils';

interface AnswerProps {
  onAnswered: () => Promise<unknown>;
  run: NorthCXAutomationRun;
}

/** Asks the person whether the run may go on. */
const Answer = memo<AnswerProps>(({ onAnswered, run }) => {
  const { data: me } = useNorthCXStatus();
  const canDecide = useCan('approvals:decide');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<boolean>();
  const [failure, setFailure] = useState<string>();
  const { approver, ask, until } = run.waiting!;
  const started = me?.name === run.by;

  const answer = async (approve: boolean) => {
    setBusy(approve);
    setFailure(undefined);
    try {
      await api.answerAutomationRun(run.id, approve, note.trim() || undefined);
      toast.success(approve ? 'It goes on.' : 'It ends here.');
      await onAnswered();
    } catch (e) {
      setFailure(inOurWords((e as Error).message));
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Flexbox gap={12}>
      <Heading>{ask}</Heading>
      <Hint>
        The run waits for an answer until {formatTime(until)}, and stops if nobody answers.
        {approver?.role && ` It asks for the ${humanize(approver.role).toLowerCase()} role.`}
        {approver?.group && ` It asks for the ${approver.group} team.`}
      </Hint>
      {started ? (
        <Hint>You started this run, so someone else has to answer.</Hint>
      ) : canDecide ? (
        <>
          <Field label={'Note, if you like'}>
            <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <FormError>{failure}</FormError>
          <Flexbox horizontal gap={8}>
            <Button
              disabled={busy === false}
              loading={busy === true}
              type={'primary'}
              onClick={() => answer(true)}
            >
              Yes, go on
            </Button>
            <Button
              danger
              disabled={busy === true}
              loading={busy === false}
              onClick={() => answer(false)}
            >
              No, stop here
            </Button>
          </Flexbox>
        </>
      ) : (
        <Hint>Your access key cannot answer it.</Hint>
      )}
    </Flexbox>
  );
});

const took = (word?: string) =>
  word === 'continue' ? 'It went on.' : word === 'stop' ? 'It stopped here.' : `It did ${word}.`;

interface RunProps {
  id: string;
  onAnswered: () => Promise<unknown>;
  onBack: () => void;
}

export const AutomationRun = memo<RunProps>(({ id, onAnswered, onBack }) => {
  const { data: run, error, mutate } = useAutomationRun(id);
  const { data: automation } = useAutomation(run?.automationId);
  if (error && !run) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!run) return <Loading debugId={'NorthCXAutomationRun'} />;

  const { good, label } = RUN_STATUS[run.status];
  // Only the newest version comes with its steps.
  const definition = automation?.version === run.version ? automation.definition : undefined;

  return (
    <Pane>
      <Flexbox gap={6}>
        <Verdict good={good}>{label}</Verdict>
        {run.error && <Hint>{inOurWords(run.error)}</Hint>}
      </Flexbox>
      {run.waiting && <Answer run={run} onAnswered={() => Promise.all([mutate(), onAnswered()])} />}
      <Facts>
        <Fact name={startedBy(run)} value={formatTime(run.startedAt)} />
        <Fact name={'Version'} value={run.version} />
      </Facts>
      <Flexbox gap={12}>
        <Heading>What it did</Heading>
        {run.steps.length === 0 && <Hint>Nothing yet.</Hint>}
        <StepList>
          {run.steps.map((step, i) => (
            <Step
              key={step.id}
              number={i + 1}
              step={definition?.steps.find(({ id: defined }) => defined === step.id) ?? step.kind}
            >
              {step.took && <Hint>{took(step.took)}</Hint>}
              {step.decidedBy && (
                <Hint>
                  {step.status === 'refused' ? 'No' : 'Yes'}, said {step.decidedBy}
                  {step.note && `: “${step.note}”`}
                </Hint>
              )}
              {step.status === 'failed' && (
                <FormError>{inOurWords(step.error ?? 'This step failed.')}</FormError>
              )}
              {hasResult(step) && <Result output={step.output!} />}
            </Step>
          ))}
        </StepList>
      </Flexbox>
      <div>
        <Button onClick={onBack}>Back to the automation</Button>
      </div>
    </Pane>
  );
});
