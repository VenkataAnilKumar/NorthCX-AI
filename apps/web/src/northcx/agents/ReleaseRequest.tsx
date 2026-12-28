'use client';

import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import type { NorthCXReleaseDecision, NorthCXReleaseRequest } from '@northcx/types';
import { memo, useState } from 'react';

import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { FormError, Heading, Hint } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import { ReasonForm } from '@/northcx/shared/ReasonForm';

import { api } from './api';

const SAID: Record<NorthCXReleaseDecision, string> = {
  approve: 'Approved.',
  cancel: 'Withdrawn.',
  reject: 'Not approved.',
};

interface ReleaseRequestProps {
  /** Another version is live now. */
  isServed: boolean;
  onDecided: () => Promise<unknown>;
  /** The version passes every check, so that NorthCX would release it. */
  ready: boolean;
  request: NorthCXReleaseRequest;
  /** Who gets the agent, as the start of a sentence. */
  users: string;
}

/** A release that waits for a second person, and what this person can do about it. */
export const ReleaseRequest = memo<ReleaseRequestProps>(
  ({ isServed, onDecided, ready, request, users }) => {
    const canDecide = useCan('releases:publish') && !request.mine;
    const canWithdraw = useCan('versions:create') && request.mine;
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<string>();
    const [refusing, setRefusing] = useState(false);
    const staging = request.environment === 'staging';

    const decide = async (decision: NorthCXReleaseDecision, note?: string) => {
      try {
        await api.decideRelease(request.id, decision, note);
        toast.success(SAID[decision]);
      } finally {
        // Also when it failed: someone else may have decided, or a check no longer passes.
        await onDecided();
      }
    };
    const act = async (decision: NorthCXReleaseDecision) => {
      setBusy(true);
      setFailure(undefined);
      try {
        await decide(decision);
      } catch (e) {
        setFailure((e as Error).message);
      } finally {
        setBusy(false);
      }
    };

    const approve = () =>
      confirmModal({
        cancelText: 'Cancel',
        content: staging
          ? 'Staging is only for trying it out. What is live does not change.'
          : `${users} can use it right away. You can ${isServed ? 'go back to what is live now' : 'take it offline again'}.`,
        okText: 'Approve',
        onOk: () => act('approve'),
        title: `Approve version ${request.version}?`,
      });

    return (
      <Flexbox gap={12}>
        <Heading>{staging ? 'Asked to put it in staging' : 'Asked to make it live'}</Heading>
        <Facts>
          <Fact
            name={'By'}
            value={request.mine ? 'You' : (request.requestedBy ?? 'Someone else')}
          />
          <Fact name={'When'} value={formatTime(request.createdAt)} />
        </Facts>
        {!canDecide && (
          <Hint>
            {request.mine
              ? 'Someone else who may make versions live has to approve it.'
              : 'Someone who may make versions live has to approve it.'}
          </Hint>
        )}
        {canDecide && !ready && (
          <Hint>You can approve it once everything it needs, listed here, is done.</Hint>
        )}
        <FormError>{failure}</FormError>
        {refusing ? (
          <ReasonForm
            danger
            action={'Do not approve'}
            hint={'At least 3 characters. The person who asked sees it.'}
            label={'What should change?'}
            minLength={3}
            onCancel={() => setRefusing(false)}
            onSubmit={(note) => decide('reject', note)}
          />
        ) : (
          <Flexbox horizontal gap={8} wrap={'wrap'}>
            {canDecide && (
              <>
                <Button disabled={!ready} loading={busy} type={'primary'} onClick={approve}>
                  Approve
                </Button>
                <Button danger disabled={busy} onClick={() => setRefusing(true)}>
                  Do not approve
                </Button>
              </>
            )}
            {canWithdraw && (
              <Button loading={busy} onClick={() => act('cancel')}>
                Withdraw it
              </Button>
            )}
          </Flexbox>
        )}
      </Flexbox>
    );
  },
);
