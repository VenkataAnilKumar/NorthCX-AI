'use client';

import { Button, Flexbox, TextArea } from '@lobehub/ui';
import { type FormEvent, memo, useState } from 'react';

import { Field, FormError } from './Form';

interface ReasonFormProps {
  action: string;
  danger?: boolean;
  hint?: string;
  label: string;
  /** NorthCX refuses a shorter reason. */
  minLength: number;
  onCancel: () => void;
  /** Whoever shows this form takes it away once this succeeds. */
  onSubmit: (reason: string) => Promise<unknown>;
}

/** Asks why, before something that NorthCX records with a reason. */
export const ReasonForm = memo<ReasonFormProps>(
  ({
    action,
    danger,
    label,
    minLength,
    hint = `At least ${minLength} characters. NorthCX keeps it in the audit log with your name.`,
    onCancel,
    onSubmit,
  }) => {
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<string>();

    const submit = async (event: FormEvent) => {
      event.preventDefault();
      setBusy(true);
      setFailure(undefined);
      try {
        await onSubmit(reason.trim());
      } catch (e) {
        setFailure((e as Error).message);
        setBusy(false);
      }
    };

    return (
      <Flexbox as={'form'} gap={8} onSubmit={submit}>
        <Field hint={hint} label={label}>
          <TextArea
            autoFocus
            autoSize={{ maxRows: 5, minRows: 2 }}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button
            danger={danger}
            disabled={reason.trim().length < minLength}
            htmlType={'submit'}
            loading={busy}
            type={'primary'}
          >
            {action}
          </Button>
          <Button disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        </Flexbox>
      </Flexbox>
    );
  },
);
