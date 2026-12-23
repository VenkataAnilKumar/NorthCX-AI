'use client';

import type { NorthCXKnowledgeSource } from '@lobechat/types';
import { Button, confirmModal, Flexbox, Input, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { northcxService } from '@/services/northcx';
import { nanoid } from '@/utils/uuid';

import { useCan, useWebsites } from './data';
import { Field, FormError, Heading, Hint, Pane } from './Form';
import { formatTime } from './helpers/format';
import { countOf, crawlSummary, idFrom, repeatLabel } from './helpers/knowledge';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  source: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '12px',
    padding: '16px',
  },
});

interface SourceFormProps {
  onCancel?: () => void;
  onSaved: (id: string) => Promise<unknown> | void;
  /** The source to change; without it the form makes a new one. */
  source?: NorthCXKnowledgeSource;
}

export const SourceForm = memo<SourceFormProps>(({ onCancel, onSaved, source }) => {
  const [name, setName] = useState(source?.name ?? '');
  const [days, setDays] = useState(source?.staleAfterDays?.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const staleAfterDays = days ? Number(days) : undefined;
  const wrongDays =
    staleAfterDays !== undefined &&
    !(Number.isInteger(staleAfterDays) && staleAfterDays >= 1 && staleAfterDays <= 3650);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      const { id } = await (source
        ? northcxService.changeKnowledgeSource({
            id: source.id,
            name: name.trim(),
            staleAfterDays: staleAfterDays ?? null,
          })
        : northcxService.createKnowledgeSource({
            id: idFrom(name, `source-${nanoid(8)}`),
            name: name.trim(),
            staleAfterDays,
          }));
      if (!source) {
        setName('');
        setDays('');
      }
      await onSaved(id);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={16} onSubmit={submit}>
      <Field label={'Name'}>
        <Input
          maxLength={200}
          placeholder={'Help centre'}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field
        hint={'Leave empty if they never go out of date.'}
        label={'Its documents go out of date after this many days'}
      >
        <Input
          inputMode={'numeric'}
          placeholder={'180'}
          value={days}
          onChange={(e) => setDays(e.target.value.trim())}
        />
      </Field>
      <FormError>{wrongDays && 'Use a whole number of days from 1 to 3650.'}</FormError>
      <FormError>{failure}</FormError>
      <Flexbox horizontal gap={8}>
        <Button
          disabled={!name.trim() || wrongDays}
          htmlType={'submit'}
          loading={saving}
          type={'primary'}
        >
          {source ? 'Save' : 'Create source'}
        </Button>
        {onCancel && (
          <Button disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </Flexbox>
    </Flexbox>
  );
});

interface KnowledgeSourcesProps {
  onChanged: () => Promise<unknown>;
  sources: NorthCXKnowledgeSource[];
}

/** Every source, with the websites it is filled from. */
const KnowledgeSources = memo<KnowledgeSourcesProps>(({ onChanged, sources }) => {
  const canEdit = useCan('knowledge:write');
  const websites = useWebsites();
  const [busy, setBusy] = useState<string>();
  const [editing, setEditing] = useState<string>();

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await action();
      await websites.mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };
  const remove = ({ id, name }: NorthCXKnowledgeSource) =>
    confirmModal({
      cancelText: 'Keep it',
      content: `This deletes “${name}” and every document in it. Agents stop using them at once. This cannot be undone.`,
      okButtonProps: { danger: true },
      okText: 'Delete source and documents',
      onOk: async () => {
        try {
          const { documents } = await northcxService.deleteKnowledgeSource(id);
          toast.success(`Deleted “${name}” and ${countOf(documents, 'document')}.`);
          await onChanged();
        } catch (e) {
          toast.error((e as Error).message);
        }
      },
      title: 'Delete this source?',
    });

  return (
    <Pane>
      <Hint>
        A source is a group of documents, such as your help centre or your returns policy.
      </Hint>
      {websites.error && (
        <FormError>Website reading could not be loaded: {websites.error.message}</FormError>
      )}
      {sources.length > 0 && (
        <ul {...stylex.props(styles.list)}>
          {sources.map((source) => {
            const last = websites.data?.crawls.find(({ sourceId }) => sourceId === source.id);
            if (editing === source.id)
              return (
                <li key={source.id} {...stylex.props(styles.source)}>
                  <Heading>Edit “{source.name}”</Heading>
                  <SourceForm
                    source={source}
                    onCancel={() => setEditing(undefined)}
                    onSaved={async () => {
                      await onChanged();
                      setEditing(undefined);
                    }}
                  />
                </li>
              );
            return (
              <li key={source.id} {...stylex.props(styles.source)}>
                <Flexbox horizontal align={'flex-start'} gap={12} justify={'space-between'}>
                  <Flexbox gap={2}>
                    <Heading>{source.name}</Heading>
                    <Hint>
                      {source.staleAfterDays
                        ? `Documents go out of date after ${source.staleAfterDays} days`
                        : 'Documents never go out of date'}
                    </Hint>
                  </Flexbox>
                  {canEdit && (
                    <Flexbox horizontal gap={8}>
                      <Button
                        aria-label={`Edit ${source.name}`}
                        size={'small'}
                        onClick={() => setEditing(source.id)}
                      >
                        Edit
                      </Button>
                      <Button
                        danger
                        aria-label={`Delete ${source.name}`}
                        size={'small'}
                        onClick={() => remove(source)}
                      >
                        Delete
                      </Button>
                    </Flexbox>
                  )}
                </Flexbox>
                {last && (
                  <Hint>
                    Last read {last.host} on {formatTime(last.startedAt)}. {crawlSummary(last)}
                  </Hint>
                )}
                {websites.data?.schedules
                  .filter(({ sourceId }) => sourceId === source.id)
                  .map((schedule) => (
                    <Flexbox gap={8} key={schedule.id}>
                      <Hint>
                        {repeatLabel(schedule.everyHours)}: reads {schedule.url}.{' '}
                        {schedule.enabled ? `Next on ${formatTime(schedule.nextRun)}.` : 'Paused.'}
                        {schedule.lastResult?.startsWith('not started') &&
                          ` The last time was ${schedule.lastResult}.`}
                      </Hint>
                      {canEdit && (
                        <Flexbox horizontal gap={8}>
                          <Button
                            loading={busy === schedule.id}
                            size={'small'}
                            onClick={() =>
                              run(schedule.id, () =>
                                northcxService.enableSchedule(schedule.id, !schedule.enabled),
                              )
                            }
                          >
                            {schedule.enabled ? 'Pause' : 'Resume'}
                          </Button>
                          <Button
                            disabled={busy === schedule.id}
                            size={'small'}
                            onClick={() =>
                              run(schedule.id, () => northcxService.deleteSchedule(schedule.id))
                            }
                          >
                            Stop repeating
                          </Button>
                        </Flexbox>
                      )}
                    </Flexbox>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
      {canEdit && (
        <>
          <Heading>New source</Heading>
          <SourceForm onSaved={onChanged} />
        </>
      )}
    </Pane>
  );
});

export default KnowledgeSources;
