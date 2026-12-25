'use client';

import { Button, Center, confirmModal, Empty, Flexbox, Segmented, toast } from '@lobehub/ui';
import type { NorthCXAccessKey, NorthCXPerson } from '@northcx/types';
import { ServerIcon, UserIcon, UsersIcon } from 'lucide-react';
import { memo, type ReactNode, useState } from 'react';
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
import { useAccessKeys, usePeople } from './data';
import { PeopleAdd } from './PeopleAdd';
import { PersonPanel } from './PersonPanel';
import { keyStanding, personStanding, sortPeople } from './utils';

interface PersonListProps {
  people: NorthCXPerson[];
  refresh: () => Promise<unknown>;
  tabs: ReactNode;
}

/** The address of the second list. */
const KEYS = { tab: 'keys' };

interface ViewProps {
  signIn: boolean;
  /** Switches between people and keys. */
  tabs?: ReactNode;
}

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

const KeysView = memo<ViewProps>(({ signIn, tabs }) => {
  const [params, setParams] = useSearchParams();
  const { data, error, mutate } = useAccessKeys();
  const ended = params.get('view') === 'ended';
  const isNew = params.get('show') === 'new';
  const go = (next: Record<string, string>) =>
    setParams({ ...KEYS, ...(ended && { view: 'ended' }), ...next }, { replace: true });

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
      listLabel={'Access keys'}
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
                    : signIn
                      ? 'Programs need one, such as your website’s server. People sign in instead.'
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
          {tabs}
          <Button block onClick={() => setParams({ ...KEYS, show: 'new' }, { replace: true })}>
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
              setParams({ ...KEYS, ...(value === 'ended' && { view: 'ended' }) }, { replace: true })
            }
          />
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {isNew ? (
        <PeopleAdd
          keys={data}
          signIn={signIn}
          onAdded={() => mutate()}
          onDone={(id) => go(id ? { id } : {})}
        />
      ) : (
        selected && <AccessKey item={selected} onRemoved={() => mutate()} />
      )}
    </SplitView>
  );
});

const PersonList = memo<PersonListProps>(({ people, refresh, tabs }) => {
  const [params, setParams] = useSearchParams();
  const { data: keys = [] } = useAccessKeys();
  const items = sortPeople(people);
  const chosen = params.get('id') ?? undefined;
  // Stays the same when somebody new goes to the top, or a role would go to the wrong person.
  const [first] = useState(items[0]?.id);
  const selected = items.find(({ id }) => id === (chosen ?? first)) ?? items[0];

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={selected?.id}
      listLabel={'People'}
      panelLabel={'About this person'}
      title={selected?.name ?? ''}
      tools={tabs}
      list={
        <>
          <Rows>
            {items.map((item) => (
              <Row
                actor={item.state === 'waiting' ? 'person' : 'neutral'}
                icon={UserIcon}
                key={item.id}
                selected={item.id === selected?.id}
                title={item.name}
                onSelect={() => setParams({ id: item.id }, { replace: true })}
              >
                <RowMeta>{personStanding(item)}</RowMeta>
              </Row>
            ))}
          </Rows>
          <ListNote>
            To add somebody, ask them to sign in to this app and open Inbox. They then appear here
            and wait for a role.
          </ListNote>
        </>
      }
      onBack={() => setParams({}, { replace: true })}
    >
      {selected && (
        <PersonPanel
          item={selected}
          key={selected.id}
          keys={keys}
          onChanged={() => {
            // Their place in the list changes: stay with them.
            setParams({ id: selected.id }, { replace: true });
            return refresh();
          }}
        />
      )}
    </SplitView>
  );
});

const PeopleView = memo(() => {
  const [params, setParams] = useSearchParams();
  const { data, error, mutate } = usePeople();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXPeople'} />;

  const { people, signIn } = data;
  if (!signIn) return <KeysView signIn={false} />;

  const keys = params.get('tab') === KEYS.tab;
  const waiting = people.filter(({ state }) => state === 'waiting').length;
  const tabs = (
    <Segmented
      block
      value={keys ? KEYS.tab : 'people'}
      options={[
        { label: waiting ? `People (${waiting} waiting)` : 'People', value: 'people' },
        { label: 'Keys', value: KEYS.tab },
      ]}
      onChange={(value) => setParams(value === KEYS.tab ? KEYS : {}, { replace: true })}
    />
  );
  return keys ? (
    <KeysView signIn tabs={tabs} />
  ) : (
    <PersonList people={people} refresh={() => mutate()} tabs={tabs} />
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
