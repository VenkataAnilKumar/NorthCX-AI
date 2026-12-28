'use client';

import { Button, Flexbox, Input, Select } from '@lobehub/ui';
import type { NorthCXAccessKey, NorthCXNewAccessKey } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { CopyBox } from '@/northcx/shared/CopyBox';
import { Field, FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { ROLES } from '@/northcx/shared/roles';

import { api } from './api';
import { LIFETIMES, nameProblem } from './utils';

const WIDE = { width: '100%' };

interface PeopleAddProps {
  keys: NorthCXAccessKey[];
  onAdded: () => Promise<unknown>;
  onDone: (id?: string) => void;
  /** People sign in, so keys are only for programs. */
  signIn: boolean;
}

export const PeopleAdd = memo<PeopleAddProps>(({ keys, onAdded, onDone, signIn }) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState(signIn ? 'channel' : 'reviewer');
  const [lifetime, setLifetime] = useState(LIFETIMES[0].value);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  // Kept only here, so that the key is gone once this page closes.
  const [added, setAdded] = useState<NorthCXNewAccessKey>();
  const forProgram = signIn || !!ROLES[role].machine;

  if (added)
    return (
      <Pane>
        <Heading>Copy the key for {added.name} now</Heading>
        <Hint>
          NorthCX does not keep it, so it cannot be shown again. If it gets lost, remove it and add
          a new one.
        </Hint>
        <CopyBox name={'key'} value={added.secret} />
        <Hint>
          {ROLES[role].machine ??
            (signIn
              ? 'Put it in the settings of the program that will use it.'
              : 'Send it privately. They sign up in this app with their own account, open Inbox and paste it there.')}
        </Hint>
        <div>
          <Button type={'primary'} onClick={() => onDone(added.id)}>
            I have copied it
          </Button>
        </div>
      </Pane>
    );

  const problem = nameProblem(name, keys);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      setAdded(
        await api.createAccessKey({
          expiresInDays: lifetime === 'never' ? undefined : Number(lifetime),
          name: name.trim(),
          role,
        }),
      );
      // The key exists by now: a list that fails to load must not look like a key that was not made.
      onAdded().catch(() => {});
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Pane>
      {signIn && (
        <Hint>
          Keys are for programs, such as your website’s server. A person needs none: they sign in to
          this app, open Inbox, and then wait for you under People.
        </Hint>
      )}
      <Flexbox as={'form'} gap={20} onSubmit={add}>
        <Field
          label={forProgram ? 'What is it for?' : 'Name'}
          hint={
            forProgram
              ? 'The audit log shows this name.'
              : 'Give each person their own key. The audit log shows this name next to everything they do.'
          }
        >
          <Input
            autoFocus
            autoComplete={'off'}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <FormError>{problem}</FormError>
        <Field hint={ROLES[role].can} label={forProgram ? 'What it may do' : 'What they may do'}>
          <Select
            options={Object.entries(ROLES).map(([value, { name: label }]) => ({ label, value }))}
            style={WIDE}
            value={role}
            onChange={(value) => setRole(String(value))}
          />
        </Field>
        <Field
          hint={'You can remove a key at any time, whatever you choose here.'}
          label={'Works for'}
        >
          <Select
            options={LIFETIMES}
            style={WIDE}
            value={lifetime}
            onChange={(value) => setLifetime(String(value))}
          />
        </Field>
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button
            disabled={!name.trim() || !!problem}
            htmlType={'submit'}
            loading={saving}
            type={'primary'}
          >
            Make the key
          </Button>
          <Button disabled={saving} onClick={() => onDone()}>
            Cancel
          </Button>
        </Flexbox>
      </Flexbox>
    </Pane>
  );
});
