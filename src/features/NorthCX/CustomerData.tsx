'use client';

import { Button, Flexbox, toast } from '@lobehub/ui';
import type { NorthCXCustomer, NorthCXCustomerTarget } from '@northcx/types';
import { exportJSONFile } from '@northcx/utils/client';
import { memo, useState } from 'react';

import { northcxService } from '@/services/northcx';

import { forgetLoaded } from './data';
import { Heading, Hint } from './Form';
import { erasedText } from './helpers/customers';
import { ReasonForm } from './ReasonForm';

interface CustomerDataProps {
  customer: NorthCXCustomer;
  onErased: () => void;
  target: NorthCXCustomerTarget;
}

/** For a customer who asks for a copy of their data, or to be forgotten. */
export const CustomerData = memo<CustomerDataProps>(({ customer, onErased, target }) => {
  const [asking, setAsking] = useState<'erase' | 'export'>();

  const download = async (reason: string) => {
    const data = await northcxService.exportCustomer(target, reason);
    exportJSONFile(data, `${customer.ref}.json`);
    setAsking(undefined);
  };
  const erase = async (reason: string) => {
    const erased = await northcxService.eraseCustomer(target, reason);
    onErased();
    toast.success(erasedText(erased));
    await forgetLoaded();
  };

  return (
    <Flexbox gap={12}>
      <Heading>Their data</Heading>
      {!asking && (
        <>
          <Hint>For a customer who asks for a copy, or asks you to delete what you hold.</Hint>
          <Flexbox horizontal gap={8} wrap={'wrap'}>
            <Button onClick={() => setAsking('export')}>Download a copy</Button>
            <Button danger onClick={() => setAsking('erase')}>
              Delete their data
            </Button>
          </Flexbox>
        </>
      )}
      {asking === 'export' && (
        <>
          <Hint>
            One file with their conversations, the files they sent, what agents remember and your
            team’s notes. Nothing in it is hidden, so check who you send it to.
          </Hint>
          <ReasonForm
            action={'Download'}
            label={'Why do you need the copy?'}
            minLength={10}
            onCancel={() => setAsking(undefined)}
            onSubmit={download}
          />
        </>
      )}
      {asking === 'erase' && (
        <>
          <Hint>
            This deletes all their conversations and files, what agents remember, your team’s notes,
            and anything of theirs waiting in the Inbox. You cannot undo it. The audit log keeps who
            did it and why. Your shop, your mailbox and your backups keep their own copies.
          </Hint>
          <ReasonForm
            danger
            action={'Delete for good'}
            label={'Why are you deleting it?'}
            minLength={10}
            onCancel={() => setAsking(undefined)}
            onSubmit={erase}
          />
        </>
      )}
    </Flexbox>
  );
});
