'use client';

import { Button, Flexbox, TextArea } from '@lobehub/ui';
import type { NorthCXAlerts } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';
import { Link } from 'react-router';

import { Field, FormError, Heading, Hint, useLeaveGuard } from '@/northcx/shared/Form';
import { useAction } from '@/northcx/shared/useAction';

import { api } from './api';
import { addressesOf, toldOf } from './utils';

interface EmailsProps {
  alerts: NorthCXAlerts;
  canChange: boolean;
  onChanged: () => Promise<unknown>;
}

const testAlert = async () => {
  const { delivery, email } = await api.test();
  const failed = [email, delivery].find((way) => way?.status === 'failed');
  if (failed) throw new Error(`${toldOf({ delivery, email })}: ${failed.error}`);
};

export const Emails = memo<EmailsProps>(({ alerts, canChange, onChanged }) => {
  const { emailProblem, emails, webhook } = alerts;
  const saved = emails.join('\n');
  const [text, setText] = useState(saved);
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const { busy, run } = useAction(onChanged);
  const typed = addressesOf(text);
  const changed = typed.join('\n') !== saved;
  useLeaveGuard(changed);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      await api.saveEmails(typed);
      await onChanged();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={16} onSubmit={submit}>
      <Heading>Who gets an email</Heading>
      <Hint>
        One email when something starts and one when it is over. An alert that comes and goes is
        emailed at most once an hour. The emails hold figures, never what a customer wrote.
      </Hint>
      {emailProblem && (emails.length > 0 || canChange) && (
        <FormError>
          {`No alert can be emailed now. ${emailProblem} `}
          <Link to={'/connections'}>Go to Connections</Link>
        </FormError>
      )}
      {canChange ? (
        <Field hint={'One on each line, at most 10.'} label={'Email addresses'}>
          <TextArea
            autoSize={{ maxRows: 10, minRows: 3 }}
            placeholder={'you@example.com'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
      ) : (
        <Hint>
          {emails.length > 0 ? emails.join(', ') : 'Nobody yet. An admin can add people.'}
        </Hint>
      )}
      <FormError>{failure}</FormError>
      {canChange && (
        <Flexbox horizontal gap={8}>
          <Button disabled={!changed} htmlType={'submit'} loading={saving} type={'primary'}>
            Save addresses
          </Button>
          {(emails.length > 0 || webhook) && (
            <Button
              disabled={changed}
              loading={busy}
              onClick={() => run(testAlert, 'The test alert was sent.')}
            >
              Send a test
            </Button>
          )}
        </Flexbox>
      )}
      {webhook && <Hint>Alerts also go to the webhook in the server’s settings file.</Hint>}
    </Flexbox>
  );
});
