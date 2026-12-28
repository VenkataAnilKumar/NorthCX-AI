'use client';

import {
  Button,
  confirmModal,
  CopyButton,
  Flexbox,
  Input,
  InputPassword,
  Select,
  toast,
} from '@lobehub/ui';
import type { NorthCXPhoneId, NorthCXPhoneSettings } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCustomerAgents } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { keyName, madeBy } from '@/northcx/shared/roles';
import { useAction } from '@/northcx/shared/useAction';

import { api } from './api';
import { usePhoneChannel } from './data';
import { NoMasterKey } from './NoMasterKey';
import { needsSecrets, type PhoneDraft, phoneDraftOf, phoneInputOf } from './utils';

const WIDE = { width: '100%' };

const WORDS = {
  sms: {
    account: 'Account SID',
    accountHint: 'It starts with AC. Twilio shows it on the first page of its console.',
    connect:
      'In the Twilio console, open your phone number. Under Messaging, choose Webhook for “A message comes in”, paste this address, choose HTTP POST and save.',
    intro:
      'You need a Twilio account with a phone number that can send and receive texts. NorthCX answers customers who text that number.',
    label: 'SMS',
    message: 'text',
    service: 'Twilio',
    token: 'Auth token',
    tokenHint: 'Twilio shows it below the Account SID.',
  },
  whatsapp: {
    account: 'Phone number ID',
    accountHint: 'Meta shows it next to the number, under WhatsApp, API Setup. It has only digits.',
    connect:
      'In your Meta app, open WhatsApp, Configuration. Enter this callback address and verify token, press Verify and save, then subscribe to “messages”.',
    intro:
      'You need a Meta app with WhatsApp and a business number. NorthCX answers customers who write to that number.',
    label: 'WhatsApp',
    message: 'WhatsApp message',
    service: 'Meta',
    token: 'Access token',
    tokenHint:
      'Make a permanent one for a system user in Meta’s business settings. The one shown under API Setup works for a day.',
  },
} as const;

interface PartProps {
  id: NorthCXPhoneId;
  /** Loads this page and the list again. */
  onChanged: () => Promise<unknown>;
}

const PhoneForm = memo<PartProps & { settings: NorthCXPhoneSettings | null }>(
  ({ id, onChanged, settings }) => {
    const words = WORDS[id];
    const { data: agents } = useCustomerAgents();
    const [draft, setDraft] = useState<PhoneDraft>(() => phoneDraftOf(settings));
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    useLeaveGuard(touched);

    const agent = draft.agent || agents?.[0]?.id || '';
    const input = phoneInputOf(id, { ...draft, agent }, settings);
    const change = (next: Partial<PhoneDraft>) => {
      setDraft((now) => ({ ...now, ...next }));
      setTouched(true);
    };
    const text = (key: keyof PhoneDraft) => ({
      autoComplete: 'off',
      onChange: (e: { target: { value: string } }) => change({ [key]: e.target.value }),
      value: draft[key],
    });
    const secretHint = (whereToFind: string) => {
      if (!settings) return `${whereToFind} It is stored encrypted and never shown again.`;
      return needsSecrets(draft, settings)
        ? `Enter it again, because the ${words.account} changed.`
        : `Saved ${formatTime(settings.savedAt)} by ${madeBy(keyName(settings.savedBy))}. Leave it empty to keep it.`;
    };

    const save = async (event: FormEvent) => {
      event.preventDefault();
      if (!input) return;
      setSaving(true);
      setFailure(undefined);
      try {
        const { settings: saved } = await api.savePhoneChannel(input);
        setDraft(phoneDraftOf(saved));
        setTouched(false);
        toast.success(
          settings ? 'Saved.' : `Saved. Now tell ${words.service} where to send messages.`,
        );
        onChanged().catch(() => {});
      } catch (e) {
        setFailure((e as Error).message);
      } finally {
        setSaving(false);
      }
    };

    return (
      <Flexbox as={'form'} gap={20} onSubmit={save}>
        <Heading>{settings ? 'Settings' : `Set up ${words.label}`}</Heading>
        <Hint>{words.intro}</Hint>
        <Field label={'Agent that answers'}>
          <Select
            style={WIDE}
            value={agent}
            options={[...new Set([...(agents ?? []).map(({ id }) => id), agent])]
              .filter(Boolean)
              .map((id) => ({ label: humanize(id), value: id }))}
            onChange={(value) => change({ agent: String(value) })}
          />
        </Field>
        {id === 'sms' && (
          <Field label={'Phone number'}>
            <Input {...text('number')} maxLength={40} placeholder={'+14155550100'} />
          </Field>
        )}
        <Field hint={words.accountHint} label={words.account}>
          <Input {...text('account')} maxLength={60} />
        </Field>
        <Field hint={secretHint(words.tokenHint)} label={words.token}>
          <InputPassword {...text('token')} autoComplete={'new-password'} maxLength={2000} />
        </Field>
        {id === 'whatsapp' && (
          <Field
            hint={secretHint('In your Meta app, under App settings, Basic.')}
            label={'App secret'}
          >
            <InputPassword {...text('appSecret')} autoComplete={'new-password'} maxLength={200} />
          </Field>
        )}
        <Field
          hint={`${words.service} sends messages to it. Whoever runs the server sets it up; the setup guide says how, under “Give the agent server a public address”.`}
          label={'Public address of this server'}
        >
          <Input
            {...text('publicAddress')}
            maxLength={300}
            placeholder={'https://hooks.example.com'}
          />
        </Field>
        <FormError>{failure}</FormError>
        <div>
          <Button
            disabled={!input || !touched}
            htmlType={'submit'}
            loading={saving}
            type={'primary'}
          >
            {settings ? 'Check and save' : 'Check and connect'}
          </Button>
        </div>
      </Flexbox>
    );
  },
);

const Copyable = memo<{ name: string; value: string }>(({ name, value }) => (
  <Flexbox horizontal align={'center'} gap={8}>
    <span>{value}</span>
    <CopyButton content={value} title={`Copy the ${name}`} />
  </Flexbox>
));

const Standing = memo<
  PartProps & {
    lastReceivedAt: number | null;
    problem: string | null;
    settings: NorthCXPhoneSettings;
  }
>(({ id, lastReceivedAt, onChanged, problem, settings: { enabled, number, ...settings } }) => {
  const { label, message, service, connect } = WORDS[id];
  const { busy, run } = useAction(onChanged);
  const remove = () =>
    confirmModal({
      cancelText: 'Keep it',
      content: `NorthCX stops answering at once and deletes what it needs to sign in to ${service}. The conversations stay.`,
      okButtonProps: { danger: true },
      okText: 'Remove it',
      onOk: () => run(() => api.removePhoneChannel(id), `${label} is no longer connected.`),
      title: `Remove ${label}?`,
    });

  return (
    <>
      {enabled && <FormError>{problem}</FormError>}
      <Facts>
        <Fact name={'State'} value={enabled ? 'On' : 'Switched off'} />
        <Fact name={'Number'} value={number} />
        <Fact
          name={'Last message'}
          value={
            lastReceivedAt === null
              ? `None yet. Send a ${message} to the number to try it.`
              : formatTime(lastReceivedAt)
          }
        />
      </Facts>
      {!enabled && <Hint>Messages that arrive while this is off are not answered.</Hint>}
      <Flexbox horizontal gap={8} wrap={'wrap'}>
        <Button
          loading={busy}
          onClick={() =>
            run(
              () => api.switchPhoneChannel(id, !enabled),
              enabled ? `${label} is switched off.` : `${label} is on.`,
            )
          }
        >
          {enabled ? 'Switch off' : 'Switch on'}
        </Button>
        <Button danger disabled={busy} onClick={remove}>
          Remove
        </Button>
      </Flexbox>
      <Heading>Tell {service} where to send messages</Heading>
      <Hint>{connect}</Hint>
      <Facts>
        <Fact name={'Address'} value={<Copyable name={'address'} value={settings.webhook} />} />
        {settings.verifyToken && (
          <Fact
            name={'Verify token'}
            value={<Copyable name={'verify token'} value={settings.verifyToken} />}
          />
        )}
      </Facts>
    </>
  );
});

/** SMS or WhatsApp, set up in the app. */
export const PhoneChannel = memo<{
  id: NorthCXPhoneId;
  lastReceivedAt: number | null;
  onListChanged: () => Promise<unknown>;
}>(({ id, lastReceivedAt, onListChanged }) => {
  const { data, error, mutate } = usePhoneChannel(id);
  const onChanged = () => Promise.all([mutate(), onListChanged()]);

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXPhoneChannel'} />;
  const { canStore, problem, settings } = data;

  return (
    <Pane>
      {settings && (
        <Standing
          id={id}
          lastReceivedAt={lastReceivedAt}
          problem={problem}
          settings={settings}
          onChanged={onChanged}
        />
      )}
      {canStore ? (
        <PhoneForm
          id={id}
          key={settings ? 'saved' : 'new'}
          settings={settings}
          onChanged={onChanged}
        />
      ) : (
        <NoMasterKey what={`set up ${WORDS[id].label}`} />
      )}
    </Pane>
  );
});
