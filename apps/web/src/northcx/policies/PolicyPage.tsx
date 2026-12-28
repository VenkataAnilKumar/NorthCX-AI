'use client';

import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import type { NorthCXPolicy, NorthCXPolicyDecision } from '@northcx/types';
import { memo, useState } from 'react';

import { useCan } from '@/northcx/shared/data';
import { FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { agentName } from '@/northcx/shared/format';
import { ReasonForm } from '@/northcx/shared/ReasonForm';
import { Table } from '@/northcx/shared/Table';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { describeCase, describeRule, OUTCOME, standingOf } from './utils';

const Part = ({ children, name }: { children: string; name: string }) => (
  <Flexbox gap={6}>
    <Heading>{name}</Heading>
    <Hint>{children}</Hint>
  </Flexbox>
);

const agentsOf = ({ appliesTo }: Pick<NorthCXPolicy, 'appliesTo'>) =>
  appliesTo?.length
    ? `${appliesTo.map(agentName).join(', ')}.`
    : 'Every customer agent, also new ones.';

/** What a policy says, and the examples that show it. */
export const PolicyPage = memo<{ policy: NorthCXPolicy }>(({ policy }) => (
  <Pane>
    <Part name={'The rule'}>{describeRule(policy)}</Part>
    <Part name={'Which agents it is for'}>{agentsOf(policy)}</Part>
    <Part name={'What happens'}>
      {policy.policy === 'tool_limit'
        ? 'The action is not done. The agent is told why and goes on with the conversation.'
        : 'The reply is not sent. The agent has to write it again, and after two more tries a person takes over.'}
    </Part>
    <Flexbox gap={12}>
      <Heading>Examples</Heading>
      <Table
        columns={['Example', 'Must be', 'Came out']}
        name={'Examples'}
        rows={policy.proof.results.map(({ expected, got, input, ok, on }, i) => ({
          key: String(i),
          values: [
            describeCase({ input, on }),
            OUTCOME[expected as keyof typeof OUTCOME] ?? 'Not given',
            <Verdict good={ok} key={'got'}>
              {got ? OUTCOME[got] : 'Not tried'}
            </Verdict>,
          ],
        }))}
      />
    </Flexbox>
  </Pane>
));

const SAID: Record<NorthCXPolicyDecision, string> = {
  approve: 'Approved. It is in force now.',
  propose: 'Sent for approval.',
  reject: 'Not approved.',
  retire: 'It is no longer in force.',
};

interface PolicyPanelProps {
  onChanged: () => Promise<unknown>;
  onEdit: () => void;
  policy: NorthCXPolicy;
}

/** Where a policy stands, and what can be done with it. */
export const PolicyPanel = memo<PolicyPanelProps>(({ onChanged, onEdit, policy }) => {
  const canWrite = useCan('versions:create');
  const canApprove = useCan('releases:publish');
  const [busy, setBusy] = useState<NorthCXPolicyDecision>();
  const [failure, setFailure] = useState<string>();
  const [refusing, setRefusing] = useState(false);
  const { decisionNote, id, inForce, proof, status } = policy;
  const { actor, label } = standingOf(policy);

  const decide = async (decision: NorthCXPolicyDecision, note?: string) => {
    await api.decidePolicy(id, decision, note);
    toast.success(SAID[decision]);
    await onChanged();
  };
  const act = async (decision: NorthCXPolicyDecision) => {
    setBusy(decision);
    setFailure(undefined);
    try {
      await decide(decision);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };
  const retire = () =>
    confirmModal({
      cancelText: 'Keep it',
      content:
        'Agents do not have to follow it any more. To use it again, change it and have it approved.',
      okButtonProps: { danger: true },
      okText: 'Take it out of force',
      onOk: () => act('retire'),
      title: `Take “${policy.name}” out of force?`,
    });

  return (
    <Flexbox gap={20}>
      <Flexbox gap={8}>
        <Verdict good={actor === 'agent' || undefined}>{label}</Verdict>
        {status === 'active' && (
          <Hint>An agent cannot leave it out, whatever its own setup says.</Hint>
        )}
        {status === 'draft' && (
          <Hint>
            {proof.passed
              ? `${inForce ? 'The change' : 'It'} does nothing until you send it for approval and someone else approves it.`
              : 'An example did not come out as it must. Change the rule or the example before you send it for approval.'}
          </Hint>
        )}
        {status === 'proposed' && (
          <Hint>
            A second person with an administrator’s key has to approve it. It cannot be changed
            until then.
          </Hint>
        )}
        {status === 'rejected' && decisionNote && <Hint>“{decisionNote}”</Hint>}
      </Flexbox>
      {inForce && status !== 'active' && (
        <Part name={'In force until a change is approved'}>
          {`${describeRule(inForce)} ${agentsOf(inForce)}`}
        </Part>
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
            await decide('reject', note);
            setRefusing(false);
          }}
        />
      ) : (
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          {status === 'proposed' && canApprove && (
            <>
              <Button
                disabled={!!busy && busy !== 'approve'}
                loading={busy === 'approve'}
                type={'primary'}
                onClick={() => act('approve')}
              >
                Approve
              </Button>
              <Button danger disabled={!!busy} onClick={() => setRefusing(true)}>
                Do not approve
              </Button>
            </>
          )}
          {status === 'draft' && canWrite && (
            <Button
              disabled={!proof.passed || (!!busy && busy !== 'propose')}
              loading={busy === 'propose'}
              type={'primary'}
              onClick={() => act('propose')}
            >
              Send for approval
            </Button>
          )}
          {status !== 'proposed' && canWrite && (
            <Button disabled={!!busy} onClick={onEdit}>
              Change it
            </Button>
          )}
          {inForce && canApprove && (
            <Button danger disabled={!!busy} type={'text'} onClick={retire}>
              Take it out of force
            </Button>
          )}
        </Flexbox>
      )}
    </Flexbox>
  );
});
