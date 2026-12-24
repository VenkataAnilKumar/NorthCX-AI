'use client';

import { Button, Center, confirmModal, Empty, Flexbox, Input, Segmented, toast } from '@lobehub/ui';
import type { NorthCXCustomer, NorthCXCustomerTarget, NorthCXOrderMatches } from '@northcx/types';
import { ContactIcon, MessageCircleIcon } from 'lucide-react';
import { type FormEvent, memo, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { shortRef } from '@/northcx/shared/customers';
import { useCan } from '@/northcx/shared/data';
import { agentName } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { api } from './api';
import { CustomerPanel, CustomerRecord } from './CustomerRecord';
import { useCustomersEnabled } from './data';
import { customerName, isOrderNumber } from './utils';

type Way = 'order' | 'reference';

const setEnabled = async (enabled: boolean, onDone: () => Promise<unknown>) => {
  try {
    await api.setCustomersEnabled(enabled);
    await onDone();
  } catch (e) {
    toast.error((e as Error).message);
  }
};

const Lookup = memo<{ onSwitchOff?: () => void }>(({ onSwitchOff }) => {
  const [params, setParams] = useSearchParams();
  const [way, setWay] = useState<Way>('reference');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [found, setFound] = useState<NorthCXOrderMatches & { orderNumber: string }>();
  // Kept only here: not in the address, and not in the cache the other screens use.
  const [opened, setOpened] = useState<{
    customer: NorthCXCustomer;
    target: NorthCXCustomerTarget;
  }>();
  const latest = useRef(0);

  const run = async (action: () => Promise<() => void>) => {
    const turn = ++latest.current;
    setBusy(true);
    setFailure(undefined);
    let finish: () => void;
    try {
      finish = await action();
    } catch (e) {
      finish = () => setFailure((e as Error).message);
    }
    // A later search must not be replaced by the answer to an earlier one.
    if (turn !== latest.current) return;
    finish();
    setBusy(false);
  };
  const open = (target: NorthCXCustomerTarget) => {
    setOpened(undefined);
    return run(async () => {
      const customer = await api.customer(target);
      return () => setOpened({ customer, target });
    });
  };

  const conversation = params.get('conversation');
  useEffect(() => {
    if (conversation) void open({ sessionId: conversation });
    // Only another conversation in the address opens another customer.
  }, [conversation]);

  const value = text.trim();
  const wrongOrder = way === 'order' && value.length >= 3 && !isOrderNumber(value);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setParams({}, { replace: true });
    setFound(undefined);
    if (way === 'reference') return void open({ customerId: value });
    setOpened(undefined);
    void run(async () => {
      const matches = await api.findOrder(value);
      return () => setFound({ ...matches, orderNumber: value });
    });
  };
  const close = () => {
    setParams({}, { replace: true });
    setOpened(undefined);
  };

  return (
    <SplitView
      chosen={!!opened}
      itemKey={opened?.customer.ref}
      listLabel={'Find a customer'}
      panelLabel={'About this customer'}
      title={opened ? customerName(opened.customer) : ''}
      list={
        <>
          {failure && <ListNote alert>{failure}</ListNote>}
          {busy && <Loading debugId={'NorthCXCustomer'} />}
          {found && found.matches.length > 0 && (
            <Rows>
              {found.matches.map((match) => (
                <Row
                  actor={'neutral'}
                  at={match.startedAt}
                  icon={MessageCircleIcon}
                  key={match.sessionId}
                  selected={match.sessionId === conversation}
                  title={match.firstMessage || 'No message'}
                  onSelect={() => {
                    if (match.customerRef) setParams({ conversation: match.sessionId });
                    else setFailure('Nobody knows who this customer was, so there is no record.');
                  }}
                >
                  <RowMeta>{agentName(match.agentId)}</RowMeta>
                  <RowMeta>
                    {match.customerRef ? shortRef(match.customerRef) : 'Customer not identified'}
                  </RowMeta>
                </Row>
              ))}
            </Rows>
          )}
          {found && (
            <ListNote>
              {found.matches.length === 0
                ? `No conversation from the last ${found.windowDays} days mentions ${found.orderNumber}.`
                : `Conversations from the last ${found.windowDays} days that mention ${found.orderNumber}, 10 at most.`}
              {found.truncated && ' There were too many conversations to look through all of them.'}
            </ListNote>
          )}
          {!found && !busy && !failure && !opened && (
            <ListNote>
              There is no list to browse, to protect your customers. You need their reference or an
              order number, and NorthCX records every record you open.
            </ListNote>
          )}
          {onSwitchOff && !opened && (
            <Flexbox padding={12}>
              <Button type={'text'} onClick={onSwitchOff}>
                Turn Customers off for everyone
              </Button>
            </Flexbox>
          )}
        </>
      }
      panel={
        opened && (
          <CustomerPanel
            {...opened}
            onChange={(customer) => setOpened({ ...opened, customer })}
            onErased={() => {
              setFound(undefined);
              setText('');
              close();
            }}
          />
        )
      }
      tools={
        <Flexbox as={'form'} gap={8} onSubmit={submit}>
          <Segmented
            block
            value={way}
            options={[
              { label: 'Reference', value: 'reference' },
              { label: 'Order number', value: 'order' },
            ]}
            onChange={(next) => {
              setWay(next as Way);
              setText('');
            }}
          />
          <Flexbox horizontal gap={8}>
            <Input
              aria-label={way === 'order' ? 'Order number' : 'Customer reference'}
              autoComplete={'off'}
              maxLength={way === 'order' ? 40 : 200}
              value={text}
              placeholder={
                way === 'order' ? 'For example 1042' : 'What your shop or CRM calls them'
              }
              onChange={(e) => setText(e.target.value)}
            />
            <Button
              disabled={way === 'order' ? !isOrderNumber(value) : !value}
              htmlType={'submit'}
              loading={busy}
              type={'primary'}
            >
              Find
            </Button>
          </Flexbox>
          {wrongOrder && (
            <ListNote alert>
              An order number has letters, digits and # . / _ - only, without spaces.
            </ListNote>
          )}
        </Flexbox>
      }
      onBack={close}
    >
      {opened && (
        <CustomerRecord {...opened} onChange={(customer) => setOpened({ ...opened, customer })} />
      )}
    </SplitView>
  );
});

const CustomersView = memo(() => {
  const canRead = useCan('customers:read');
  const isAdmin = useCan('keys:manage');
  const { data: enabled, error, mutate } = useCustomersEnabled();

  if (!canRead)
    return (
      <Center flex={1} padding={24}>
        <Empty
          description={'Ask your NorthCX admin for a key that can.'}
          icon={ContactIcon}
          title={'Your access key cannot open customer records'}
        />
      </Center>
    );
  if (error && enabled === undefined) return <LoadError error={error} onRetry={() => mutate()} />;
  if (enabled === undefined) return <Loading debugId={'NorthCXCustomers'} />;
  if (!enabled)
    return (
      <Center flex={1} gap={16} padding={24}>
        <Empty
          description={'Nobody can open customer records until an admin turns this on.'}
          icon={ContactIcon}
          title={'Customers is turned off'}
        />
        {isAdmin && <Button onClick={() => setEnabled(true, mutate)}>Turn it on</Button>}
      </Center>
    );

  const switchOff = () =>
    confirmModal({
      cancelText: 'Keep it on',
      content: 'Nobody can look customers up until an admin turns it on again. Nothing is deleted.',
      okButtonProps: { danger: true },
      okText: 'Turn it off',
      onOk: () => setEnabled(false, mutate),
      title: 'Turn Customers off for everyone?',
    });
  return <Lookup onSwitchOff={isAdmin ? switchOff : undefined} />;
});

const Customers = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Customers</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <CustomersView />
    </ConnectGate>
  </Flexbox>
));

export default Customers;
