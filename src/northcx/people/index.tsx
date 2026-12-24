'use client';

import { Button, Center, confirmModal, Empty, Flexbox, Segmented, toast } from '@lobehub/ui';
import type { NorthCXAccessKey } from '@northcx/types';
import { ServerIcon, UserIcon, UsersIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan, useNorthCXStatus } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Hint, Pane } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { keyName, madeBy, roleName, ROLES } from '@/northcx/shared/roles';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { api } from './api';
import { useAccessKeys } from './data';
import { PeopleAdd } from './PeopleAdd';
import { keyStanding } from './utils';

interface AccessKeyProps {
  item: NorthCXAccessKey;
  onRemoved: () => Promise<unknown>;
}

const AccessKey = memo<AccessKeyProps>(({ item, onRemoved }) => {
  const [removing, setRemoving] = useState(false);
  const { mutate: refreshStatus } = useNorthCXStatus();
  const name = keyName(item.name);

  const remove = async () => {
    setRemoving(true);
    try {
      await api.removeAccessKey(item.id);
      toast.success(`The key for ${name} no longer works.`);
      // Without a key of their own there is nothing left to load here.
      await (item.mine ? refreshStatus() : onRemoved());
    } catch (e) {
      toast.error((e as Error).message);
      // Someone else may have removed it first.
      await onRemoved();
    } finally {
      setRemoving(false);
    }
  };
  const confirm = () =>
    confirmModal({
      cancelText: 'Keep it',
      content: item.mine
        ? 'This is the key you are using. You lose access at once, and need another key to come back.'
        : 'It stops working at once and cannot be brought back. What they did stays in the audit log.',
      okButtonProps: { danger: true },
      okText: 'Remove it',
      onOk: remove,
      title: `Remove the key for ${name}?`,
    });

  return (
    <Pane>
      <Facts>
        <Fact name={'Role'} value={roleName(item.role)} />
      </Facts>
      {ROLES[item.role] && <Hint>{ROLES[item.role].can}</Hint>}
      <Facts>
        {item.agents && <Fact name={'Only for'} value={item.agents.map(humanize).join(', ')} />}
        {item.environments && (
          <Fact name={'Only in'} value={item.environments.map(humanize).join(', ')} />
        )}
        <Fact
          name={'Last used'}
          value={item.lastUsedAt === null ? 'Never' : formatTime(item.lastUsedAt)}
        />
        <Fact
          name={'Added'}
          value={`${formatTime(item.createdAt)}, by ${madeBy(item.createdBy)}`}
        />
        {item.revokedAt === null ? (
          <Fact
            name={item.active ? 'Works until' : 'Ended'}
            value={item.expiresAt === null ? 'Someone removes it' : formatTime(item.expiresAt)}
          />
        ) : (
          <Fact
            name={'Removed'}
            value={`${formatTime(item.revokedAt)}${item.revokedBy ? `, by ${madeBy(item.revokedBy)}` : ''}`}
          />
        )}
      </Facts>
      {item.active && (
        <>
          <Hint>
            To change what someone may do, remove this key and add a new one with another role.
          </Hint>
          <div>
            <Button danger loading={removing} onClick={confirm}>
              Remove this key
            </Button>
          </div>
        </>
      )}
    </Pane>
  );
});

const PeopleView = memo(() => {
  const [params, setParams] = useSearchParams();
  const { data, error, mutate } = useAccessKeys();
  const ended = params.get('view') === 'ended';
  const isNew = params.get('show') === 'new';
  const go = (next: Record<string, string>) =>
    setParams({ ...(ended && { view: 'ended' }), ...next }, { replace: true });

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXPeople'} />;

  const items = data.filter(({ active }) => active !== ended);
  const chosen = isNew ? undefined : (params.get('id') ?? undefined);
  // A key that was just removed stays open, although it left this list.
  const selected = data.find(({ id }) => id === chosen) ?? items[0];

  return (
    <SplitView
      chosen={isNew || !!chosen}
      itemKey={isNew ? 'new' : selected?.id}
      listLabel={'People and keys'}
      panelLabel={'About this key'}
      title={isNew ? 'Add a key' : selected ? keyName(selected.name) : ''}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {items.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={UsersIcon}
                title={ended ? 'Nothing removed yet' : 'No keys yet'}
                description={
                  ended
                    ? 'Keys that were removed or ran out appear here.'
                    : 'Add one for each person, so the audit log can name them.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {items.map((item) => {
                const standing = keyStanding(item);
                const machine = !ROLES[item.role] || ROLES[item.role].machine;
                return (
                  <Row
                    actor={'neutral'}
                    icon={machine ? ServerIcon : UserIcon}
                    key={item.id}
                    selected={!isNew && item.id === selected?.id}
                    title={keyName(item.name)}
                    onSelect={() => go({ id: item.id })}
                  >
                    <RowMeta>
                      {roleName(item.role)}
                      {item.mine && ' · You'}
                    </RowMeta>
                    {standing && <RowMeta>{standing}</RowMeta>}
                  </Row>
                );
              })}
            </Rows>
          )}
          <ListNote>
            A key in the server’s settings (NORTHCX_API_KEY) is an admin key too, and is not listed.
          </ListNote>
        </>
      }
      tools={
        <Flexbox gap={8}>
          <Button block onClick={() => setParams({ show: 'new' }, { replace: true })}>
            Add a key
          </Button>
          <Segmented
            block
            value={ended ? 'ended' : 'active'}
            options={[
              { label: 'Working', value: 'active' },
              { label: 'Removed or ended', value: 'ended' },
            ]}
            onChange={(value) =>
              setParams(value === 'ended' ? { view: 'ended' } : {}, { replace: true })
            }
          />
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {isNew ? (
        <PeopleAdd keys={data} onAdded={() => mutate()} onDone={(id) => go(id ? { id } : {})} />
      ) : (
        selected && <AccessKey item={selected} onRemoved={() => mutate()} />
      )}
    </SplitView>
  );
});

const Guarded = memo(() =>
  useCan('keys:manage') ? (
    <PeopleView />
  ) : (
    <Center flex={1} padding={24}>
      <Empty
        description={'Ask your NorthCX admin.'}
        icon={UsersIcon}
        title={'Only an admin can see and change who has access'}
      />
    </Center>
  ),
);

const People = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>People and keys</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <Guarded />
    </ConnectGate>
  </Flexbox>
));

export default People;
