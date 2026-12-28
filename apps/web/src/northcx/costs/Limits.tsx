'use client';

import { Button, confirmModal, Flexbox, Input, toast } from '@lobehub/ui';
import type { NorthCXCosts, NorthCXLimitsInput } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { Field, FormError, Heading, Hint, useLeaveGuard } from '@/northcx/shared/Form';

import { api } from './api';
import { limitReached, limitsOf } from './utils';

interface LimitsProps extends Pick<NorthCXCosts, 'currency' | 'limits' | 'today'> {
  onChanged: () => Promise<unknown>;
}

export const Limits = memo<LimitsProps>(({ currency, limits, onChanged, today }) => {
  const [draft, setDraft] = useState({
    currency,
    money: limits.dailyMoneyLimit?.toString() ?? '',
    tokens: limits.dailyTokenLimit?.toLocaleString('en-US') ?? '',
  });
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  useLeaveGuard(touched);

  const text = (key: keyof typeof draft) => ({
    onChange: (e: { target: { value: string } }) => {
      setDraft((now) => ({ ...now, [key]: e.target.value }));
      setTouched(true);
      setFailure(undefined);
    },
    value: draft[key],
  });

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    setFailure(undefined);
    try {
      await action();
      setTouched(false);
      toast.success(done);
      onChanged().catch(() => {});
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const save = (input: NorthCXLimitsInput) => run(() => api.saveLimits(input), 'Saved.');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = limitsOf(draft);
    if (typeof input === 'string') return setFailure(input);
    // Amounts counted so far were in the currency shown now.
    if (!limitReached({ limits: { ...limits, ...input }, today })) return void save(input);
    confirmModal({
      cancelText: 'Cancel',
      content:
        'Today’s use is already over this limit. Agents stop answering at once, and new messages go to a person until midnight UTC.',
      okButtonProps: { danger: true },
      okText: 'Set it anyway',
      onOk: () => save(input),
      title: 'Stop agents for today?',
    });
  };

  const remove = () =>
    confirmModal({
      cancelText: 'Keep them',
      content: 'The limits in the server’s settings file apply again, if there are any there.',
      okButtonProps: { danger: true },
      okText: 'Remove them',
      onOk: () => run(api.removeLimits, 'The limits are removed.'),
      title: 'Remove these limits?',
    });

  return (
    <Flexbox as={'form'} gap={16} onSubmit={submit}>
      <Heading>Daily limits</Heading>
      <Hint>
        When a limit is reached, agents stop asking the AI model and hand each new message to a
        person, until midnight UTC. The answer that crosses the limit is still finished, so the day
        can end a little above it.
      </Hint>
      <Field hint={'Leave it empty for no limit.'} label={'Most to spend in a day'}>
        <Input {...text('money')} inputMode={'decimal'} maxLength={12} placeholder={'20.00'} />
      </Field>
      <Field
        hint={'Prices use this currency too. Costs already counted are not converted.'}
        label={'Currency'}
      >
        <Input {...text('currency')} autoComplete={'off'} maxLength={3} />
      </Field>
      <Field
        hint={'Tokens are pieces of words, read and written. Leave it empty for no limit.'}
        label={'Most tokens in a day'}
      >
        <Input {...text('tokens')} inputMode={'numeric'} maxLength={16} placeholder={'1,000,000'} />
      </Field>
      <FormError>{failure}</FormError>
      <Flexbox horizontal gap={8}>
        <Button disabled={!touched} htmlType={'submit'} loading={saving} type={'primary'}>
          Save limits
        </Button>
        {limits.setInApp && (
          <Button danger disabled={saving} onClick={remove}>
            Remove limits
          </Button>
        )}
      </Flexbox>
    </Flexbox>
  );
});
