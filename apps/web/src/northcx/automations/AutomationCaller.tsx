'use client';

import { Button, confirmModal, Flexbox } from '@lobehub/ui';
import { memo, useState } from 'react';
import { Link } from 'react-router';

import { CopyBox } from '@/northcx/shared/CopyBox';
import { useCan } from '@/northcx/shared/data';
import { FormError, Heading, Hint } from '@/northcx/shared/Form';

import { api } from './api';
import { hookPath, tryCommand } from './utils';

/** What the other system needs to start an automation. */
export const AutomationCaller = memo<{ id: string }>(({ id }) => {
  const canPublish = useCan('releases:publish');
  // Kept only here, so that the secret is gone once this page closes.
  const [secret, setSecret] = useState<string>();
  const [failure, setFailure] = useState<string>();

  const make = () =>
    confirmModal({
      cancelText: 'Cancel',
      content:
        'If another system already uses a secret for this automation, that one stops working at once.',
      okText: 'Make a secret',
      onOk: async () => {
        setFailure(undefined);
        try {
          setSecret((await api.newAutomationSecret(id)).secret);
        } catch (e) {
          setFailure((e as Error).message);
        }
      },
      title: 'Make a new signing secret?',
    });

  return (
    <Flexbox gap={16}>
      <Heading>What the other system needs</Heading>
      <Flexbox gap={6}>
        <Hint>
          The address to call with POST. Put the public address of your agent server in front; the
          setup guide says how to give it one, under “Let another system start an automation”.
        </Hint>
        <CopyBox name={'address'} value={hookPath(id)} />
      </Flexbox>
      <Hint>
        An access key with the role “Another system”, from{' '}
        <Link to={'/people'}>People and keys</Link>. It can start automations and nothing else.
      </Hint>
      <Flexbox gap={8}>
        {secret ? (
          <>
            <Hint>
              The signing secret. Copy it now: it cannot be shown again. If it gets lost, make a new
              one.
            </Hint>
            <CopyBox name={'secret'} value={secret} />
          </>
        ) : (
          <>
            <Hint>
              A signing secret. The other system signs every call with it, so nobody can change what
              it sends.
            </Hint>
            {canPublish ? (
              <div>
                <Button onClick={make}>Make a signing secret</Button>
              </div>
            ) : (
              <Hint>An admin or a release manager can make one here.</Hint>
            )}
          </>
        )}
        <FormError>{failure}</FormError>
      </Flexbox>
      <Flexbox gap={6}>
        <Hint>
          To try it, fill in the first three lines and run this in a terminal. It works once the
          automation is approved.
        </Hint>
        <CopyBox name={'command'} value={tryCommand(id)} />
      </Flexbox>
      <Hint>
        Only one run goes on at a time. If the answer is 409 or 429, the call did not start anything
        and has to be sent again later.
      </Hint>
    </Flexbox>
  );
});
