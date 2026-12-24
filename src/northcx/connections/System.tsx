'use client';

import { Button, Checkbox, confirmModal, Flexbox, InputPassword } from '@lobehub/ui';
import type { NorthCXSystem, NorthCXSystemReview } from '@northcx/types';
import { type FormEvent, memo, useEffect, useState } from 'react';

import { Fact, Facts } from '@/northcx/shared/Facts';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import { keyName, madeBy } from '@/northcx/shared/roles';

import { api } from './api';
import { useAction } from './useAction';
import { offerNote, usedBy } from './utils';

interface SystemProps {
  onChanged: () => Promise<unknown>;
  system: NorthCXSystem;
}

const Standing = memo<SystemProps>(({ onChanged, system }) => {
  const { enabled, id, name, problem, token, url } = system;
  const { busy, run } = useAction(onChanged);
  const remove = () =>
    confirmModal({
      cancelText: 'Keep it',
      content:
        'Agents can no longer use its actions, and the access token is deleted here. Nothing changes in the system itself.',
      okButtonProps: { danger: true },
      okText: 'Disconnect it',
      onOk: () => run(() => api.removeSystem(id), `${humanize(name)} is no longer connected.`),
      title: `Disconnect ${humanize(name)}?`,
    });

  return (
    <>
      {enabled && <FormError>{problem}</FormError>}
      <Facts>
        <Fact name={'State'} value={enabled ? 'On' : 'Switched off'} />
        <Fact name={'Address'} value={url} />
        {token && (
          <Fact
            name={'Access token'}
            value={`Saved ${formatTime(token.savedAt)} by ${madeBy(keyName(token.savedBy))}`}
          />
        )}
      </Facts>
      <Flexbox horizontal gap={8} wrap={'wrap'}>
        <Button
          loading={busy}
          onClick={() =>
            run(
              () => api.changeSystem({ enabled: !enabled, id }),
              `${humanize(name)} is ${enabled ? 'switched off' : 'on'}.`,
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
});

/** What the system offers now, to tick what agents may use. */
const Choose = memo<SystemProps & { onDone: () => void }>(({ onChanged, onDone, system }) => {
  const [review, setReview] = useState<NorthCXSystemReview>();
  const [chosen, setChosen] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  useLeaveGuard(touched);

  const load = async () => {
    setFailure(undefined);
    try {
      const now = await api.reviewSystem(system.id);
      setReview(now);
      setChosen(now.tools.filter(({ approved }) => approved).map(({ name }) => name));
      setTouched(false);
    } catch (e) {
      setFailure((e as Error).message);
    }
  };
  useEffect(() => {
    load();
  }, [system.id]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!review) return;
    setSaving(true);
    setFailure(undefined);
    try {
      await api.allowActions({
        id: system.id,
        tools: Object.fromEntries(
          review.tools
            .filter(({ name }) => chosen.includes(name))
            .map(({ fingerprint, name }) => [name, fingerprint]),
        ),
      });
      setTouched(false);
      await onChanged().catch(() => {});
      onDone();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={16} onSubmit={save}>
      <Heading>Choose what agents may use</Heading>
      <Hint>
        {review
          ? 'Tick the actions to allow. If the system changes one later, it stops until you allow it again.'
          : !failure && 'Asking the system what it offers…'}
      </Hint>
      {review?.tools.map((tool) => (
        <Flexbox gap={2} key={tool.name}>
          <Checkbox
            checked={chosen.includes(tool.name)}
            onChange={(on) => {
              setChosen((now) =>
                on ? [...now, tool.name] : now.filter((name) => name !== tool.name),
              );
              setTouched(true);
            }}
          >
            {humanize(tool.serverName)}
          </Checkbox>
          <Hint>{tool.description}</Hint>
          <Hint>{offerNote(tool)}</Hint>
        </Flexbox>
      ))}
      {review && review.skipped.length > 0 && (
        <Hint>
          Cannot be used:{' '}
          {review.skipped
            .map(({ name, reason }) => `“${humanize(name)}”, because ${reason}`)
            .join('; ')}
          .
        </Hint>
      )}
      <FormError>{failure}</FormError>
      <Flexbox horizontal gap={8} wrap={'wrap'}>
        {review ? (
          <Button disabled={!touched} htmlType={'submit'} loading={saving} type={'primary'}>
            Allow what is ticked
          </Button>
        ) : (
          failure && <Button onClick={load}>Try again</Button>
        )}
        <Button onClick={onDone}>Close</Button>
      </Flexbox>
    </Flexbox>
  );
});

const Actions = memo<SystemProps>(({ onChanged, system }) => {
  const { actions, id, name, trusted } = system;
  const [choosing, setChoosing] = useState(actions.length === 0);
  const { busy, run } = useAction(onChanged);

  return (
    <>
      {choosing ? (
        <Choose
          key={String(trusted)}
          system={system}
          onChanged={onChanged}
          onDone={() => setChoosing(false)}
        />
      ) : (
        <Flexbox gap={12}>
          <Heading>What agents can do with it</Heading>
          <Hint>
            {actions.length > 0
              ? 'Give an action to an agent under Agents.'
              : 'Nothing is allowed yet, so no agent can use this system.'}
          </Hint>
          {actions.length > 0 && (
            <Facts>
              {actions.map(({ agents, effect, name: action }) => (
                <Fact
                  key={action}
                  name={humanize(action)}
                  value={`${effect === 'read' ? 'Looks things up' : 'Changes something, so a person approves each use'}. ${usedBy(agents)}`}
                />
              ))}
            </Facts>
          )}
          <div>
            <Button onClick={() => setChoosing(true)}>Choose actions</Button>
          </div>
        </Flexbox>
      )}
      <Flexbox gap={8}>
        <Heading>Approvals</Heading>
        <Checkbox
          checked={trusted}
          disabled={busy}
          onChange={(value) =>
            run(
              () => api.changeSystem({ id, trusted: value }),
              value
                ? `${humanize(name)} now says which actions only look things up.`
                : 'Every action of this system now waits for a person.',
            )
          }
        >
          Actions that only look things up run without a person
        </Checkbox>
        <Hint>
          The system itself says which ones those are, so switch this on only if you trust whoever
          runs it. Everything else always waits in the Inbox. After a change, make each agent that
          uses the system live again.
        </Hint>
      </Flexbox>
    </>
  );
});

const NewToken = memo<SystemProps>(({ onChanged, system: { id, token } }) => {
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  useLeaveGuard(!!value);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      await api.changeSystem({ id, token: value.trim() });
      setValue('');
      onChanged().catch(() => {});
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={12} onSubmit={save}>
      <Heading>{token ? 'Replace the access token' : 'Add an access token'}</Heading>
      <Field label={'New access token'}>
        <InputPassword
          autoComplete={'new-password'}
          maxLength={4000}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </Field>
      <FormError>{failure}</FormError>
      <div>
        <Button disabled={!value.trim()} htmlType={'submit'} loading={saving}>
          Check and save
        </Button>
      </div>
    </Flexbox>
  );
});

export const System = memo<SystemProps & { canStore: boolean }>(({ canStore, ...props }) => (
  <Pane>
    <Standing {...props} />
    <Actions {...props} />
    {canStore && <NewToken {...props} />}
  </Pane>
));
