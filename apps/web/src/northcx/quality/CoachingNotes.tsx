'use client';

import { Button, Flexbox, Input, TextArea, toast } from '@lobehub/ui';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCan, useNorthCXStatus } from '@/northcx/shared/data';
import { Field, FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';

import { api } from './api';
import { useCoachingNotes } from './data';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  note: { margin: 0, fontSize: '15px', lineHeight: 1.5, overflowWrap: 'anywhere' },
});

interface NotesProps {
  /** Given where the notes are about several conversations. */
  onOpen?: (sessionId: string) => void;
  sessionId?: string;
}

const Notes = memo<NotesProps>(({ onOpen, sessionId }) => {
  const isAdmin = useCan('keys:manage');
  const { data: status } = useNorthCXStatus();
  const { data, error, mutate } = useCoachingNotes(sessionId);
  const [deleting, setDeleting] = useState<string>();

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXCoachingNotes'} />;
  if (data.length === 0) return <Hint>No notes yet.</Hint>;

  const remove = async (id: string) => {
    setDeleting(id);
    try {
      await api.deleteCoachingNote(id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      // Refresh after a failure too: a colleague may have deleted it first.
      await mutate();
      setDeleting(undefined);
    }
  };

  return (
    <ul {...stylex.props(styles.list)}>
      {data.map(({ about, author, createdAt, id, note, sessionId: conversation }) => (
        <li key={id}>
          <p {...stylex.props(styles.note)}>
            <strong>{about}:</strong> {note}
          </p>
          <Hint>
            {author}, {formatTime(createdAt)}
          </Hint>
          <Flexbox horizontal gap={8}>
            {onOpen && (
              <Button size={'small'} onClick={() => onOpen(conversation)}>
                Open the conversation
              </Button>
            )}
            {(author === status?.name || isAdmin) && (
              <Button
                danger
                aria-label={`Delete the note “${note}”`}
                loading={deleting === id}
                size={'small'}
                type={'text'}
                onClick={() => remove(id)}
              >
                Delete
              </Button>
            )}
          </Flexbox>
        </li>
      ))}
    </ul>
  );
});

interface ConversationCoachingProps {
  /** Who the note is for unless the reviewer changes it. */
  about: string;
  sessionId: string;
}

/** The notes on one conversation, and a form to add one. */
export const ConversationCoaching = memo<ConversationCoachingProps>(
  ({ about: suggested, sessionId }) => {
    const { mutate } = useCoachingNotes(sessionId);
    const [about, setAbout] = useState(suggested);
    const [text, setText] = useState('');
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();

    const add = async (event: FormEvent) => {
      event.preventDefault();
      setSaving(true);
      setFailure(undefined);
      try {
        await api.addCoachingNote({ about: about.trim(), note: text.trim(), sessionId });
        setText('');
        await mutate();
      } catch (e) {
        setFailure((e as Error).message);
      } finally {
        setSaving(false);
      }
    };

    return (
      <Flexbox gap={12}>
        <Heading>Coaching notes</Heading>
        <Notes sessionId={sessionId} />
        <Flexbox as={'form'} gap={12} onSubmit={add}>
          <Field label={'Who is it for?'}>
            <Input maxLength={80} value={about} onChange={(e) => setAbout(e.target.value)} />
          </Field>
          <Field
            label={'What to keep doing, or do next time'}
            hint={
              'Everyone who reviews can read it. Leave out customer details: NorthCX refuses them.'
            }
          >
            <TextArea
              autoSize={{ maxRows: 6, minRows: 2 }}
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <FormError>{failure}</FormError>
          <div>
            <Button
              disabled={about.trim().length < 2 || text.trim().length < 5}
              htmlType={'submit'}
              loading={saving}
            >
              Add note
            </Button>
          </div>
        </Flexbox>
      </Flexbox>
    );
  },
);

/** The newest notes on every conversation. */
export const CoachingPage = memo<{ onOpen: (sessionId: string) => void }>(({ onOpen }) => (
  <Pane>
    <Hint>
      Short notes on what to keep doing or change, written while reviewing a conversation. These are
      the newest 100.
    </Hint>
    <Notes onOpen={onOpen} />
  </Pane>
));
