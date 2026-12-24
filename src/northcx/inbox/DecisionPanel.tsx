'use client';

import { Button, Flexbox, Switch, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';
import { Link } from 'react-router';

import { ActorTag } from '@/northcx/shared/actor';
import { customerPath, shortRef } from '@/northcx/shared/customers';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { formatValue, humanize } from '@/northcx/shared/format';
import type { QueueItem } from '@/northcx/shared/queue';

import { api } from './api';
import { checkOf, failureOf, interruptionOf } from './utils';

const styles = stylex.create({
  label: { fontSize: '13px', color: cssVar.colorTextSecondary },
  text: { margin: 0, fontSize: '14px', lineHeight: 1.5, color: cssVar.colorTextSecondary },
  title: { margin: 0, fontSize: '18px', fontWeight: 700, lineHeight: 1.3 },
});

interface DecisionPanelProps {
  item: QueueItem;
  onDone: () => Promise<unknown>;
}

const DecisionPanel = memo<DecisionPanelProps>(({ item, onDone }) => {
  const allowed = useCan(item.kind === 'approval' ? 'approvals:decide' : 'handoffs:resolve');
  const canOpenCustomer = useCan('customers:read');
  const [note, setNote] = useState('');
  const [returnToAgent, setReturnToAgent] = useState(true);
  const [busy, setBusy] = useState<'approve' | 'happened' | 'notHappened' | 'reject' | 'resolve'>();

  const run = async (action: NonNullable<typeof busy>, call: () => Promise<string>) => {
    setBusy(action);
    try {
      toast.success(await call());
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      // Refresh after a failure too: a colleague may have decided first.
      await onDone();
      setBusy(undefined);
    }
  };

  const decide = (approved: boolean) =>
    run(approved ? 'approve' : 'reject', async () => {
      const done = await api.decide(item.id, approved, note.trim() || undefined);
      if (done.state === 'failed')
        throw new Error(
          `Approved, but the action failed: ${failureOf(done) ?? 'no reason given'}. Check whether it went through before trying again.`,
        );
      if (done.resume.error)
        throw new Error(
          `Your decision is recorded, but the agent could not continue: ${done.resume.error}`,
        );
      return approved
        ? 'Approved. The agent is carrying on.'
        : 'Rejected. The customer has been told.';
    });

  const settle = (happened: boolean) =>
    run(happened ? 'happened' : 'notHappened', async () => {
      const done = await api.settle(item.id, happened, note.trim());
      if (done.resume.error)
        throw new Error(
          `What you found is recorded, but the agent could not tell the customer: ${done.resume.error}`,
        );
      return 'Recorded. The customer has been told.';
    });

  const viewOnly = item.open && !allowed && (
    <p {...stylex.props(styles.text)}>
      Your access key can look but not act on this. Ask your NorthCX admin for a key that can.
    </p>
  );

  const common = (
    <>
      <Fact name={'Agent'} value={item.agentId ? humanize(item.agentId) : 'Not given'} />
      <Fact
        name={'Customer'}
        value={
          item.customerRef && canOpenCustomer ? (
            <Link to={customerPath(item.sessionId)}>{shortRef(item.customerRef)}</Link>
          ) : item.customerRef ? (
            shortRef(item.customerRef)
          ) : (
            'Not identified'
          )
        }
      />
    </>
  );

  if (item.kind === 'approval') {
    const { approval } = item;
    const interruption = interruptionOf(approval);
    const check = checkOf(approval);
    return (
      <Flexbox gap={18}>
        <Flexbox align={'flex-start'} gap={10}>
          <ActorTag actor={item.open ? 'person' : 'neutral'}>
            {interruption
              ? 'Needs checking'
              : item.open
                ? 'Waiting for a decision'
                : humanize(approval.state)}
          </ActorTag>
          <h2 {...stylex.props(styles.title)}>{humanize(approval.tool)}</h2>
          {interruption && <p {...stylex.props(styles.text)}>{interruption}</p>}
        </Flexbox>
        <Facts>
          {Object.entries(approval.input).map(([name, value]) => (
            <Fact key={name} name={humanize(name)} value={formatValue(value)} />
          ))}
          <Fact
            name={interruption ? 'Why it needed approval' : 'Why it waits'}
            value={approval.reason}
          />
          {common}
          {approval.decided_by && <Fact name={'Decided by'} value={approval.decided_by} />}
          {failureOf(approval) && <Fact name={'What went wrong'} value={failureOf(approval)!} />}
          {approval.note && <Fact name={'Note'} value={approval.note} />}
          {check && <Fact name={'Checked by'} value={check.by} />}
          {check && <Fact name={'What they found'} value={check.note} />}
        </Facts>
        {viewOnly}
        {interruption && allowed && (
          <Flexbox gap={12}>
            <label htmlFor={'check-note'} {...stylex.props(styles.label)}>
              Look in the system this action changes. What did you find?
            </label>
            <TextArea
              autoSize={{ maxRows: 6, minRows: 2 }}
              id={'check-note'}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              disabled={!!busy || !note.trim()}
              loading={busy === 'happened'}
              onClick={() => settle(true)}
            >
              It happened
            </Button>
            <Button
              disabled={!!busy || !note.trim()}
              loading={busy === 'notHappened'}
              onClick={() => settle(false)}
            >
              It did not happen
            </Button>
            <p {...stylex.props(styles.text)}>
              The action is not run again. The customer is told what you found, and it goes in the
              audit log with your name.
            </p>
          </Flexbox>
        )}
        {item.open && !interruption && allowed && (
          <Flexbox gap={12}>
            <label htmlFor={'decision-note'} {...stylex.props(styles.label)}>
              Note for the audit log. Needed when you reject.
            </label>
            <TextArea
              autoSize={{ maxRows: 6, minRows: 2 }}
              id={'decision-note'}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              disabled={!!busy}
              loading={busy === 'approve'}
              type={'primary'}
              onClick={() => decide(true)}
            >
              Approve
            </Button>
            <Button
              danger
              disabled={!!busy || !note.trim()}
              loading={busy === 'reject'}
              onClick={() => decide(false)}
            >
              Reject
            </Button>
            <p {...stylex.props(styles.text)}>
              Nothing happens until you decide. If you approve, the action runs once.
            </p>
          </Flexbox>
        )}
      </Flexbox>
    );
  }

  const { handoff } = item;
  return (
    <Flexbox gap={18}>
      <Flexbox align={'flex-start'} gap={10}>
        <ActorTag actor={item.open ? 'person' : 'neutral'}>
          {item.open ? 'Needs a person' : 'Finished'}
        </ActorTag>
        <h2 {...stylex.props(styles.title)}>{handoff.reason}</h2>
        {handoff.summary && <p {...stylex.props(styles.text)}>{handoff.summary}</p>}
      </Flexbox>
      <Facts>
        {handoff.queue && <Fact name={'Queue'} value={humanize(handoff.queue)} />}
        {common}
        {handoff.resolvedBy && <Fact name={'Finished by'} value={handoff.resolvedBy} />}
        {handoff.note && <Fact name={'What was done'} value={handoff.note} />}
      </Facts>
      {viewOnly}
      {item.open && allowed && (
        <Flexbox gap={12}>
          <label htmlFor={'resolve-note'} {...stylex.props(styles.label)}>
            What did you do?
          </label>
          <TextArea
            autoSize={{ maxRows: 6, minRows: 2 }}
            id={'resolve-note'}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Flexbox horizontal align={'center'} gap={10} justify={'space-between'}>
            <span id={'return-label'} {...stylex.props(styles.text)}>
              Give the conversation back to the agent
            </span>
            <Switch
              aria-labelledby={'return-label'}
              checked={returnToAgent}
              onChange={setReturnToAgent}
            />
          </Flexbox>
          <Button
            disabled={!!busy || !note.trim()}
            loading={busy === 'resolve'}
            type={'primary'}
            onClick={() =>
              run('resolve', async () => {
                await api.resolve(item.id, note.trim(), returnToAgent);
                return 'Finished.';
              })
            }
          >
            Finish
          </Button>
        </Flexbox>
      )}
    </Flexbox>
  );
});

export default DecisionPanel;
