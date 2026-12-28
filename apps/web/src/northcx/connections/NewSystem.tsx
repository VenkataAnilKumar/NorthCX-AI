'use client';

import { Button, Flexbox, Input, InputPassword, toast } from '@lobehub/ui';
import { type FormEvent, memo, useState } from 'react';

import { Field, FormError, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { idFrom } from '@/northcx/shared/format';

import { api } from './api';
import { NoMasterKey } from './NoMasterKey';

const EMPTY = { name: '', token: '', url: '' };

interface NewSystemProps {
  canStore: boolean;
  onAdded: (id: string) => Promise<unknown>;
}

export const NewSystem = memo<NewSystemProps>(({ canStore, onAdded }) => {
  const [draft, setDraft] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  useLeaveGuard(draft !== EMPTY);

  const name = idFrom(draft.name, '').slice(0, 24).replace(/-$/, '');
  const text = (key: keyof typeof EMPTY) => ({
    onChange: (e: { target: { value: string } }) =>
      setDraft((now) => ({ ...now, [key]: e.target.value })),
    value: draft[key],
  });

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      const token = draft.token.trim() || undefined;
      const { id } = await api.addSystem({ name, token, url: draft.url.trim() });
      setDraft(EMPTY);
      toast.success('Connected. Now choose what agents may use.');
      await onAdded(id);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Pane>
      <Flexbox as={'form'} gap={20} onSubmit={add}>
        <Hint>
          NorthCX can use the actions of any system that has an MCP address. MCP is a standard way
          to offer actions to an AI; the system’s help pages say whether it has one.
        </Hint>
        <Field
          hint={'For your team. It also becomes the first word of each action.'}
          label={'Name'}
        >
          <Input {...text('name')} autoComplete={'off'} maxLength={24} placeholder={'Warehouse'} />
        </Field>
        <Field label={'MCP address'}>
          <Input
            {...text('url')}
            autoComplete={'off'}
            maxLength={500}
            placeholder={'https://mcp.example.com/mcp'}
          />
        </Field>
        {canStore ? (
          <Field
            hint={'It is stored encrypted and never shown again.'}
            label={'Access token (if the system asks for one)'}
          >
            <InputPassword {...text('token')} autoComplete={'new-password'} maxLength={4000} />
          </Field>
        ) : (
          <NoMasterKey what={'enter an access token'} />
        )}
        <FormError>{failure}</FormError>
        <div>
          <Button
            disabled={!name || !draft.url.trim()}
            htmlType={'submit'}
            loading={saving}
            type={'primary'}
          >
            Check and connect
          </Button>
        </div>
      </Flexbox>
    </Pane>
  );
});
