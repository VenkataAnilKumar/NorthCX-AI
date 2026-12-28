'use client';

import { Button, confirmModal, Flexbox, Input, Select, toast } from '@lobehub/ui';
import type { NorthCXAccessKey, NorthCXPerson } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { useNorthCXStatus } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import { madeBy, ROLES } from '@/northcx/shared/roles';

import { api } from './api';
import { keysCalled, PERSON_ROLES } from './utils';

const WIDE = { width: '100%' };

interface PersonPanelProps {
  item: NorthCXPerson;
  keys: NorthCXAccessKey[];
  onChanged: () => Promise<unknown>;
}

export const PersonPanel = memo<PersonPanelProps>(({ item, keys, onChanged }) => {
  const { mutate: refreshStatus } = useNorthCXStatus();
  const [name, setName] = useState(item.name);
  const [role, setRole] = useState(item.role ?? 'reviewer');
  const [busy, setBusy] = useState<'remove' | 'save'>();
  const [failure, setFailure] = useState<string>();
  const { state } = item;
  const active = state === 'active';
  const ownKeys = keysCalled(item.name, keys);

  const run = async (what: 'remove' | 'save', action: () => Promise<unknown>, done: string) => {
    setBusy(what);
    setFailure(undefined);
    try {
      await action();
      toast.success(done);
      if (item.mine) await refreshStatus();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      // Somebody else may have changed this person first.
      await onChanged();
      setBusy(undefined);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const wanted = name.trim();
    run(
      'save',
      () => api.giveRole(item.id, role, wanted),
      active ? `Saved. It counts for ${wanted} now.` : `${wanted} can work in NorthCX now.`,
    );
  };

  const remove = () =>
    confirmModal({
      cancelText: 'Keep it',
      content: item.mine
        ? 'You lose access at once. Another admin has to let you back in.'
        : 'They lose access at once, and so do their assistants. What they did stays in the audit log.',
      okButtonProps: { danger: true },
      okText: 'Remove access',
      onOk: () =>
        run('remove', () => api.removePerson(item.id), `${item.name} has no access any more.`),
      title: `Remove ${item.name}’s access?`,
    });

  return (
    <Pane>
      <Facts>
        <Fact name={'Email'} value={item.email || 'None'} />
        <Fact
          name={state === 'waiting' ? 'Asked' : 'First asked'}
          value={formatTime(item.askedAt)}
        />
        {active && (
          <Fact
            name={'Last used'}
            value={item.lastUsedAt === null ? 'Never' : formatTime(item.lastUsedAt)}
          />
        )}
        {active && item.roleAt !== null && (
          <Fact
            name={'Role given'}
            value={`${formatTime(item.roleAt)}, by ${madeBy(item.roleBy ?? '')}`}
          />
        )}
        {item.removedAt !== null && (
          <Fact
            name={'Removed'}
            value={`${formatTime(item.removedAt)}, by ${madeBy(item.removedBy ?? '')}`}
          />
        )}
      </Facts>
      {!item.emailConfirmed && !active && (
        <Hint>
          Nobody has checked that this address is theirs. Ask them whether they signed up before you
          let them in.
        </Hint>
      )}
      <Flexbox as={'form'} gap={20} onSubmit={save}>
        <Field
          hint={'The audit log shows this name next to everything they do.'}
          label={'Name in NorthCX'}
        >
          <Input
            autoComplete={'off'}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field hint={ROLES[role]?.can} label={'What they may do'}>
          <Select
            options={PERSON_ROLES}
            style={WIDE}
            value={role}
            onChange={(value) => setRole(String(value))}
          />
        </Field>
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button
            disabled={!name.trim() || (active && role === item.role && name.trim() === item.name)}
            htmlType={'submit'}
            loading={busy === 'save'}
            type={'primary'}
          >
            {active ? 'Save' : state === 'removed' ? 'Give access again' : 'Give this role'}
          </Button>
          {state !== 'removed' && (
            <Button danger loading={busy === 'remove'} onClick={remove}>
              {active ? 'Remove access' : 'Do not let them in'}
            </Button>
          )}
        </Flexbox>
      </Flexbox>
      {ownKeys && (
        <Hint>
          There is also an access key called {item.name}. It keeps working on its own. If it is
          theirs, remove it under Keys.
        </Hint>
      )}
    </Pane>
  );
});
