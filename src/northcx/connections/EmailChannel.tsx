'use client';

import { Button, confirmModal, Flexbox, Input, InputPassword, Select, toast } from '@lobehub/ui';
import type { NorthCXEmailChannel, NorthCXEmailSettings } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCustomerAgents } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { countOf, formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { keyName, madeBy } from '@/northcx/shared/roles';

import { api } from './api';
import { useEmailChannel } from './data';
import { draftOf, type EmailDraft, inputOf, needsPassword } from './utils';

const WIDE = { width: '100%' };

interface ChangedProps {
  /** Loads this page and the list again. */
  onChanged: () => Promise<unknown>;
}

const EmailForm = memo<ChangedProps & { settings: NorthCXEmailSettings | null }>(
  ({ onChanged, settings }) => {
    const { data: agents } = useCustomerAgents();
    const [draft, setDraft] = useState<EmailDraft>(() => draftOf(settings));
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    useLeaveGuard(touched);

    const agent = draft.agent || agents?.[0]?.id || '';
    const full = { ...draft, agent, username: draft.username || draft.address };
    const input = inputOf(full, settings);
    const change = (next: Partial<EmailDraft>) => {
      setDraft((now) => ({ ...now, ...next }));
      setTouched(true);
    };
    const text = (key: keyof EmailDraft) => ({
      autoComplete: 'off',
      onChange: (e: { target: { value: string } }) => change({ [key]: e.target.value }),
      value: draft[key],
    });

    const save = async (event: FormEvent) => {
      event.preventDefault();
      if (!input) return;
      setSaving(true);
      setFailure(undefined);
      try {
        const { settings: saved } = await api.saveEmailChannel(input);
        setDraft(draftOf(saved));
        setTouched(false);
        toast.success(
          settings ? 'Saved.' : `NorthCX now answers mail that arrives at ${input.address}.`,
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
        <Heading>{settings ? 'Settings' : 'Set up email'}</Heading>
        <Hint>
          NorthCX reads the inbox of this mailbox every 30 seconds and answers from the same
          address. It answers only mail that arrives after you connect it, and never moves or
          deletes anything.
        </Hint>
        <Field label={'Email address customers write to'}>
          <Input {...text('address')} maxLength={254} placeholder={'support@example.com'} />
        </Field>
        <Field label={'Name customers see (optional)'}>
          <Input {...text('fromName')} maxLength={80} />
        </Field>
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
        <Heading>Signing in to the mailbox</Heading>
        <Hint>
          Your mail provider’s help pages list the servers. For Gmail they are imap.gmail.com with
          port 993 and smtp.gmail.com with port 587, and you need an app password. Mailboxes that do
          not accept a password from other programs, such as Microsoft 365, cannot be connected
          here.
        </Hint>
        <Field label={'User name'}>
          <Input
            {...text('username')}
            maxLength={254}
            placeholder={draft.address || 'Usually the email address'}
          />
        </Field>
        <Field
          label={'Password'}
          hint={
            settings && !needsPassword(full, settings)
              ? `Saved ${formatTime(settings.savedAt)} by ${madeBy(keyName(settings.savedBy))}. Leave it empty to keep it.`
              : settings
                ? 'Enter it again, because the user name or a server changed.'
                : 'It is stored encrypted and never shown again.'
          }
        >
          <InputPassword {...text('password')} autoComplete={'new-password'} maxLength={500} />
        </Field>
        <Flexbox horizontal gap={12} wrap={'wrap'}>
          <Flexbox flex={'3 1 220px'}>
            <Field label={'Server for reading (IMAP)'}>
              <Input {...text('imapHost')} maxLength={253} placeholder={'imap.example.com'} />
            </Field>
          </Flexbox>
          <Flexbox flex={'1 1 90px'}>
            <Field label={'Port'}>
              <Input {...text('imapPort')} inputMode={'numeric'} maxLength={5} />
            </Field>
          </Flexbox>
        </Flexbox>
        <Flexbox horizontal gap={12} wrap={'wrap'}>
          <Flexbox flex={'3 1 220px'}>
            <Field label={'Server for sending (SMTP)'}>
              <Input {...text('smtpHost')} maxLength={253} placeholder={'smtp.example.com'} />
            </Field>
          </Flexbox>
          <Flexbox flex={'1 1 90px'}>
            <Field label={'Port for sending'}>
              <Input {...text('smtpPort')} inputMode={'numeric'} maxLength={5} />
            </Field>
          </Flexbox>
        </Flexbox>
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

const SendTest = memo(() => {
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string>();

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setFailure(undefined);
    try {
      await api.testEmailChannel(to.trim());
      toast.success(`Sent to ${to.trim()}. Check that it arrives, also in the spam folder.`);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={12} onSubmit={send}>
      <Heading>Send a test</Heading>
      <Field label={'To your own address'}>
        <Input
          autoComplete={'email'}
          maxLength={254}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </Field>
      <FormError>{failure}</FormError>
      <div>
        <Button disabled={!to.trim()} htmlType={'submit'} loading={sending}>
          Send a test
        </Button>
      </div>
    </Flexbox>
  );
});

const Standing = memo<ChangedProps & { data: NorthCXEmailChannel; settings: NorthCXEmailSettings }>(
  ({ data: { checkedAt, problem, skipped, waiting }, onChanged, settings: { enabled } }) => {
    const [busy, setBusy] = useState(false);
    const run = async (action: () => Promise<unknown>, done: string) => {
      setBusy(true);
      try {
        await action();
        toast.success(done);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        await onChanged().catch(() => {});
        setBusy(false);
      }
    };
    const remove = () =>
      confirmModal({
        cancelText: 'Keep it',
        content:
          'NorthCX stops reading the mailbox at once and deletes the password. The conversations stay.',
        okButtonProps: { danger: true },
        okText: 'Remove it',
        onOk: () => run(api.removeEmailChannel, 'Email is no longer connected.'),
        title: 'Remove this mailbox?',
      });

    return (
      <>
        {enabled && <FormError>{problem}</FormError>}
        <Facts>
          <Fact name={'State'} value={enabled ? 'On' : 'Switched off'} />
          {enabled && checkedAt !== null && (
            <Fact name={'Last looked at the mailbox'} value={formatTime(checkedAt)} />
          )}
          {waiting > 0 && (
            <Fact
              name={'Could not be answered yet'}
              value={`${countOf(waiting, 'message')}. NorthCX keeps trying for a day.`}
            />
          )}
          {skipped > 0 && (
            <Fact
              name={'Not answered'}
              value={`${countOf(skipped, 'message')}, because they were over 10 MB, unreadable, or failed for a day. Look in the mailbox.`}
            />
          )}
        </Facts>
        {!enabled && (
          <Hint>
            Mail that arrives while this is off is not answered, also not after you switch it on
            again.
          </Hint>
        )}
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          <Button
            loading={busy}
            onClick={() =>
              run(
                () => api.switchEmailChannel(!enabled),
                enabled ? 'Email is switched off.' : 'Email is on.',
              )
            }
          >
            {enabled ? 'Switch off' : 'Switch on'}
          </Button>
          <Button danger disabled={busy} onClick={remove}>
            Remove
          </Button>
        </Flexbox>
      </>
    );
  },
);

export const EmailChannel = memo<{ onListChanged: () => Promise<unknown> }>(({ onListChanged }) => {
  const { data, error, mutate } = useEmailChannel();
  const onChanged = () => Promise.all([mutate(), onListChanged()]);

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXEmailChannel'} />;
  const { canStore, settings } = data;

  return (
    <Pane>
      {settings && <Standing data={data} settings={settings} onChanged={onChanged} />}
      {canStore ? (
        <EmailForm key={settings ? 'saved' : 'new'} settings={settings} onChanged={onChanged} />
      ) : (
        <>
          <Heading>Passwords cannot be stored yet</Heading>
          <Hint>
            Whoever runs the server adds NORTHCX_MASTER_KEY to its settings and restarts it. The
            setup guide says how to make one. Then you can set up email here.
          </Hint>
        </>
      )}
      {canStore && settings && <SendTest />}
    </Pane>
  );
});
