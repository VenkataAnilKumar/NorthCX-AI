'use client';

import { Button, confirmModal, Flexbox, Input, InputPassword, toast } from '@lobehub/ui';
import type { NorthCXShop, NorthCXShopSettings } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { keyName, madeBy } from '@/northcx/shared/roles';

import { api } from './api';
import { useShop } from './data';
import { NoMasterKey } from './NoMasterKey';
import { amountOf, formatMoney, sameAddress, shopInputOf, usedBy } from './utils';

interface ChangedProps {
  onChanged: () => Promise<unknown>;
}

const ShopForm = memo<ChangedProps & { settings: NorthCXShopSettings | null }>(
  ({ onChanged, settings }) => {
    const [draft, setDraft] = useState({ address: settings?.address ?? '', key: '', secret: '' });
    const [touched, setTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    useLeaveGuard(touched);

    const input = shopInputOf(draft, settings);
    const text = (key: keyof typeof draft) => ({
      onChange: (e: { target: { value: string } }) => {
        setDraft((now) => ({ ...now, [key]: e.target.value }));
        setTouched(true);
      },
      value: draft[key],
    });

    const save = async (event: FormEvent) => {
      event.preventDefault();
      if (!input) return;
      setSaving(true);
      setFailure(undefined);
      try {
        const { settings: saved } = await api.saveShop(input);
        setDraft({ address: saved?.address ?? '', key: '', secret: '' });
        setTouched(false);
        toast.success(settings ? 'Saved.' : 'The shop is connected.');
        onChanged().catch(() => {});
      } catch (e) {
        setFailure((e as Error).message);
      } finally {
        setSaving(false);
      }
    };

    return (
      <Flexbox as={'form'} gap={20} onSubmit={save}>
        <Heading>{settings ? 'Settings' : 'Connect a WooCommerce shop'}</Heading>
        <Hint>
          In WordPress, open WooCommerce, Settings, Advanced, REST API and add a key. Choose
          Read/Write if agents may make refunds, or Read if they only look orders up.
        </Hint>
        <Field label={'Address of the shop'}>
          <Input
            {...text('address')}
            autoComplete={'off'}
            maxLength={300}
            placeholder={'https://shop.example.com'}
          />
        </Field>
        <Field label={'Consumer key'}>
          <Input {...text('key')} autoComplete={'off'} maxLength={200} placeholder={'ck_…'} />
        </Field>
        <Field
          label={'Consumer secret'}
          hint={
            settings && sameAddress(draft.address, settings)
              ? `Saved ${formatTime(settings.savedAt)} by ${madeBy(keyName(settings.savedBy))}. Leave both parts empty to keep them.`
              : settings
                ? 'Enter both parts again, because the address changed.'
                : 'Both parts are stored encrypted and never shown again.'
          }
        >
          <InputPassword {...text('secret')} autoComplete={'new-password'} maxLength={200} />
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

const RefundLimit = memo<ChangedProps & { settings: NorthCXShopSettings }>(
  ({ onChanged, settings: { currency, refundLimit } }) => {
    const [text, setText] = useState(refundLimit ?? '');
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    const amount = amountOf(text);
    const same = amount === (refundLimit === null ? null : Number(refundLimit));

    const save = async (next: number | null) => {
      setSaving(true);
      setFailure(undefined);
      try {
        const { settings } = await api.limitRefunds(next);
        setText(settings?.refundLimit ?? '');
        toast.success(
          next === null
            ? 'Every refund now waits for a person.'
            : `Agents now refund up to ${formatMoney(String(next), currency)} per order without a person.`,
        );
        onChanged().catch(() => {});
      } catch (e) {
        setFailure((e as Error).message);
      } finally {
        setSaving(false);
      }
    };
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (amount === undefined || same) return;
      if (amount === null) return void save(null);
      confirmModal({
        cancelText: 'Cancel',
        content: `Agents will send back up to ${formatMoney(String(amount), currency)} per order on their own. Above that, a person still decides.`,
        okText: 'Allow it',
        onOk: () => save(amount),
        title: 'Allow refunds without a person?',
      });
    };

    return (
      <Flexbox as={'form'} gap={12} onSubmit={submit}>
        <Heading>Refunds without a person</Heading>
        <Hint>
          {refundLimit === null
            ? 'Every refund waits in the Inbox until a person approves it.'
            : `Up to ${formatMoney(refundLimit, currency)} per order in all, an agent refunds on its own. Above that, a person decides.`}
        </Hint>
        <Field
          hint={'Leave it empty so that a person decides on every refund.'}
          label={`Most per order, in ${currency}`}
        >
          <Input
            inputMode={'decimal'}
            maxLength={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <FormError>{failure}</FormError>
        <div>
          <Button disabled={amount === undefined || same} htmlType={'submit'} loading={saving}>
            Save
          </Button>
        </div>
      </Flexbox>
    );
  },
);

const Standing = memo<ChangedProps & { problem: string | null; settings: NorthCXShopSettings }>(
  ({ onChanged, problem, settings: { canRefund, enabled } }) => {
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
          'Agents can no longer look up orders or make refunds, and the key is deleted here. Nothing changes in the shop.',
        okButtonProps: { danger: true },
        okText: 'Disconnect it',
        onOk: () => run(api.removeShop, 'The shop is no longer connected.'),
        title: 'Disconnect this shop?',
      });

    return (
      <>
        {enabled && <FormError>{problem}</FormError>}
        <Facts>
          <Fact name={'State'} value={enabled ? 'On' : 'Switched off'} />
          <Fact
            name={'The key may'}
            value={canRefund ? 'Read orders and make refunds' : 'Only read orders'}
          />
        </Facts>
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          <Button
            loading={busy}
            onClick={() =>
              run(
                () => api.switchShop(!enabled),
                enabled ? 'The shop is switched off.' : 'The shop is on.',
              )
            }
          >
            {enabled ? 'Switch off' : 'Switch on'}
          </Button>
          <Button danger disabled={busy} onClick={remove}>
            Disconnect
          </Button>
        </Flexbox>
      </>
    );
  },
);

const Actions = memo<{ actions: NorthCXShop['actions'] }>(({ actions }) => (
  <Flexbox gap={12}>
    <Heading>What agents can do with it</Heading>
    <Hint>
      Give an action to an agent under Agents. A customer sees an order only after they write its
      number and the email address on it.
    </Hint>
    <Facts>
      {actions.map(({ agents, effect, name }) => (
        <Fact
          key={name}
          name={humanize(name)}
          value={`${effect === 'read' ? 'Looks things up' : 'Changes something'}. ${usedBy(agents)}`}
        />
      ))}
    </Facts>
  </Flexbox>
));

export const Shop = memo(() => {
  const { data, error, mutate } = useShop();
  const onChanged = () => mutate();

  if (error && !data) return <LoadError error={error} onRetry={onChanged} />;
  if (!data) return <Loading debugId={'NorthCXShop'} />;
  const { actions, canStore, problem, settings } = data;

  return (
    <Pane>
      {settings && (
        <>
          <Standing problem={problem} settings={settings} onChanged={onChanged} />
          <Actions actions={actions} />
          {settings.canRefund && (
            <RefundLimit
              key={settings.refundLimit ?? 'none'}
              settings={settings}
              onChanged={onChanged}
            />
          )}
        </>
      )}
      {canStore ? (
        <ShopForm key={settings ? 'saved' : 'new'} settings={settings} onChanged={onChanged} />
      ) : (
        <NoMasterKey what={'connect a shop'} />
      )}
    </Pane>
  );
});
