'use client';

import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import type { NorthCXAutomationAction, NorthCXAutomationDetail } from '@northcx/types';
import { CircleCheckIcon, CircleXIcon, ClockIcon, HandIcon } from 'lucide-react';
import { memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ReasonForm } from '@/northcx/shared/ReasonForm';
import { Row, RowMeta, Rows } from '@/northcx/shared/SplitView';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { Step, StepList } from './AutomationSteps';
import { useAutomation, useAutomationRuns } from './data';
import { describeTrigger, inOurWords, RUN_STATUS, standingOf, startedBy } from './utils';

interface AutomationPageProps {
  id: string;
  onOpenRun: (runId: string) => void;
}

/** What an automation does, and what came of it. */
export const AutomationPage = memo<AutomationPageProps>(({ id, onOpenRun }) => {
  const { data, error, mutate } = useAutomation(id);
  const { data: runs } = useAutomationRuns(id);
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXAutomation'} />;
  const { description, steps, trigger } = data.definition;

  return (
    <Pane>
      {description && <Hint>{description}</Hint>}
      <Flexbox gap={6}>
        <Heading>When it starts</Heading>
        <Hint>
          {describeTrigger(trigger)}
          {trigger.when && `, only if ${trigger.when}`}
        </Hint>
      </Flexbox>
      <Flexbox gap={12}>
        <Heading>What it does</Heading>
        <StepList>
          {steps.map((step, i) => (
            <Step key={step.id} number={i + 1} step={step} />
          ))}
        </StepList>
      </Flexbox>
      <Flexbox gap={12}>
        <Heading>Past runs</Heading>
        {runs?.length === 0 && <Hint>It has not run yet.</Hint>}
        {!!runs?.length && (
          <Rows>
            {runs.map((run) => {
              const { good, label } = RUN_STATUS[run.status];
              return (
                <Row
                  actor={run.waiting ? 'person' : 'neutral'}
                  at={run.startedAt}
                  key={run.id}
                  selected={false}
                  title={label}
                  icon={
                    run.waiting
                      ? HandIcon
                      : good === undefined
                        ? ClockIcon
                        : good
                          ? CircleCheckIcon
                          : CircleXIcon
                  }
                  onSelect={() => onOpenRun(run.id)}
                >
                  <RowMeta>{startedBy(run)}</RowMeta>
                </Row>
              );
            })}
          </Rows>
        )}
      </Flexbox>
    </Pane>
  );
});

const SAID: Record<NorthCXAutomationAction, string> = {
  approve: 'Approved. It is on now.',
  pause: 'Paused.',
  propose: 'Sent for approval.',
  reject: 'Not approved.',
  resume: 'It is on again.',
  retire: 'Turned off.',
};

interface AutomationPanelProps {
  enabled: boolean;
  id: string;
  onChanged: () => Promise<unknown>;
  onEdit: () => void;
  onOpenRun: (runId: string) => void;
}

/** Where an automation stands, and what can be done with it. */
export const AutomationPanel = memo<AutomationPanelProps>((props) => {
  // The page beside this panel shows the loading and error states.
  const { data, mutate } = useAutomation(props.id);
  return data ? <Actions {...props} automation={data} refresh={mutate} /> : null;
});

interface ActionsProps extends AutomationPanelProps {
  automation: NorthCXAutomationDetail;
  refresh: () => Promise<unknown>;
}

const Actions = memo<ActionsProps>(
  ({ automation, enabled, id, onChanged, onEdit, onOpenRun, refresh }) => {
    const canWrite = useCan('versions:create');
    const canPublish = useCan('releases:publish');
    const canRun = useCan('automations:run');
    const [busy, setBusy] = useState<string>();
    const [failure, setFailure] = useState<string>();
    const [refusing, setRefusing] = useState(false);
    const { decisionNote, nextRun, paused, status, version, versions } = automation;
    const { actor, label } = standingOf(automation);
    const running = versions.find((other) => other.status === 'published')?.version;
    // Its secret is only shown on the agent server.
    const byWebhook = automation.trigger.type === 'webhook';
    const isChange = running !== undefined && running !== version;

    const act = async (name: string, run: () => Promise<unknown>) => {
      setBusy(name);
      setFailure(undefined);
      try {
        await run();
      } catch (e) {
        setFailure(inOurWords((e as Error).message));
      } finally {
        setBusy(undefined);
      }
    };
    const change = async (action: NorthCXAutomationAction, note?: string) => {
      await api.changeAutomation(id, action, note);
      toast.success(SAID[action]);
      await Promise.all([refresh(), onChanged()]);
    };
    const button = (action: NorthCXAutomationAction, text: string, primary = false) => (
      <Button
        disabled={!!busy && busy !== action}
        loading={busy === action}
        type={primary ? 'primary' : 'default'}
        onClick={() => act(action, () => change(action))}
      >
        {text}
      </Button>
    );

    const turnOff = () =>
      confirmModal({
        cancelText: 'Keep it on',
        content: 'It no longer starts. To use it again, change it and have it approved.',
        okButtonProps: { danger: true },
        okText: 'Turn it off',
        onOk: () => act('retire', () => change('retire')),
        title: 'Turn this automation off?',
      });

    return (
      <Flexbox gap={20}>
        <Flexbox gap={8}>
          <Verdict good={actor === 'agent' || undefined}>{label}</Verdict>
          {isChange && (
            <Hint>
              This is version {version}. Until it is approved, version {running}{' '}
              {paused ? 'is the one that is paused' : 'keeps running'}.
            </Hint>
          )}
          {status === 'draft' && (
            <Hint>
              It does nothing until you send it for approval and someone else approves it.
            </Hint>
          )}
          {status === 'proposed' && (
            <Hint>
              A second person with an administrator’s key has to approve it. It cannot be changed
              until then.
            </Hint>
          )}
          {(status === 'rejected' || status === 'proposed') && decisionNote && (
            <Hint>“{decisionNote}”</Hint>
          )}
          {!enabled && running !== undefined && (
            <Hint>All automations are stopped, so it does not run.</Hint>
          )}
        </Flexbox>

        {running !== undefined && (
          <Facts>
            {nextRun && !paused && enabled && (
              <Fact name={'Next run'} value={formatTime(nextRun)} />
            )}
            <Fact name={'Running version'} value={running} />
          </Facts>
        )}

        <FormError>{failure}</FormError>

        {refusing ? (
          <ReasonForm
            danger
            action={'Do not approve'}
            label={'What should change?'}
            minLength={3}
            onCancel={() => setRefusing(false)}
            onSubmit={async (note) => {
              await change('reject', note);
              setRefusing(false);
            }}
          />
        ) : (
          <Flexbox horizontal gap={8} wrap={'wrap'}>
            {status === 'proposed' && canPublish && (
              <>
                {button('approve', 'Approve', true)}
                <Button danger disabled={!!busy} onClick={() => setRefusing(true)}>
                  Do not approve
                </Button>
              </>
            )}
            {status === 'draft' && canWrite && button('propose', 'Send for approval', true)}
            {running !== undefined && canRun && enabled && !paused && (
              <Button
                disabled={!!busy && busy !== 'run'}
                loading={busy === 'run'}
                type={status === 'published' ? 'primary' : 'default'}
                onClick={() =>
                  act('run', async () => {
                    const { id: runId } = await api.runAutomation(id);
                    await onChanged();
                    onOpenRun(runId);
                  })
                }
              >
                Run it now
              </Button>
            )}
            {status !== 'proposed' && canWrite && !byWebhook && (
              <Button disabled={!!busy} onClick={onEdit}>
                Change it
              </Button>
            )}
            {running !== undefined && canPublish && (
              <>
                {paused ? button('resume', 'Resume') : button('pause', 'Pause')}
                <Button danger disabled={!!busy} type={'text'} onClick={turnOff}>
                  Turn it off
                </Button>
              </>
            )}
          </Flexbox>
        )}
        {byWebhook && canWrite && (
          <Hint>Another system starts it, so it can only be changed on the agent server.</Hint>
        )}
        {!canWrite && !canRun && <Hint>Your access key can only look at automations.</Hint>}
      </Flexbox>
    );
  },
);
