'use client';

import { Button, Flexbox, Input, toast } from '@lobehub/ui';
import type { NorthCXCustomer, NorthCXCustomerTarget } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { BotIcon, MessageCircleIcon } from 'lucide-react';
import { type FormEvent, memo, useState } from 'react';
import { useNavigate } from 'react-router';

import { useCan, useNorthCXStatus } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { FormError, Heading, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import { outcomeOf } from '@/northcx/shared/outcomes';
import { ReasonForm } from '@/northcx/shared/ReasonForm';
import { Row, RowMeta, Rows } from '@/northcx/shared/SplitView';

import { api } from './api';
import { CustomerData } from './CustomerData';
import { conversationMeta, ratingText, timelineLimit } from './utils';

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  note: { margin: 0, fontSize: '15px', lineHeight: 1.5, overflowWrap: 'anywhere' },
  title: { margin: 0, fontSize: '18px', fontWeight: 700, lineHeight: 1.3 },
});

interface CustomerProps {
  customer: NorthCXCustomer;
  onChange: (customer: NorthCXCustomer) => void;
  target: NorthCXCustomerTarget;
}

const Notes = memo<CustomerProps>(({ customer, onChange, target }) => {
  const canWrite = useCan('customers:write');
  const isAdmin = useCan('keys:manage');
  const { data: status } = useNorthCXStatus();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string>();
  const [failure, setFailure] = useState<string>();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      const note = await api.addCustomerNote(target, text.trim());
      setText('');
      onChange({ ...customer, notes: [note, ...customer.notes] });
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const remove = async (id: string) => {
    setDeleting(id);
    try {
      await api.deleteCustomerNote(target, id);
      onChange({ ...customer, notes: customer.notes.filter((note) => note.id !== id) });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(undefined);
    }
  };

  return (
    <Flexbox gap={12}>
      <Heading>Notes from your team</Heading>
      {canWrite && (
        <Flexbox as={'form'} gap={8} onSubmit={add}>
          <Flexbox horizontal gap={8}>
            <Input
              aria-label={'New note'}
              maxLength={300}
              placeholder={'Prefers a call in the morning'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button disabled={text.trim().length < 5} htmlType={'submit'} loading={saving}>
              Add note
            </Button>
          </Flexbox>
          <FormError>{failure}</FormError>
        </Flexbox>
      )}
      <Hint>
        Agents do not see these. A customer who asks for their data gets them, so write with care.
      </Hint>
      {customer.notes.length > 0 && (
        <ul {...stylex.props(styles.list)}>
          {customer.notes.map(({ author, createdAt, id, note }) => (
            <li key={id}>
              <p {...stylex.props(styles.note)}>{note}</p>
              <Flexbox horizontal align={'center'} gap={8}>
                <Hint>
                  {author}, {formatTime(createdAt)}
                </Hint>
                {canWrite && (author === status?.name || isAdmin) && (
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
      )}
    </Flexbox>
  );
});

/** A customer's conversations, and what the team wrote about them. */
export const CustomerRecord = memo<CustomerProps>((props) => {
  const { customer } = props;
  const navigate = useNavigate();
  const limit = timelineLimit(customer);

  return (
    <Pane>
      <Flexbox gap={4}>
        <Heading>Conversations</Heading>
        {customer.timeline.length === 0 ? (
          <Hint>None in the last {customer.windowDays} days.</Hint>
        ) : (
          <Rows>
            {customer.timeline.map((conversation) => {
              const { actor, label } = outcomeOf(conversation);
              return (
                <Row
                  actor={actor}
                  at={conversation.endedAt}
                  icon={actor === 'person' ? MessageCircleIcon : BotIcon}
                  key={conversation.sessionId}
                  selected={false}
                  title={conversation.firstMessage || 'No message'}
                  onSelect={() =>
                    navigate(`/conversations?id=${encodeURIComponent(conversation.sessionId)}`)
                  }
                >
                  <RowMeta>{label}</RowMeta>
                  <RowMeta>{conversationMeta(conversation)}</RowMeta>
                </Row>
              );
            })}
          </Rows>
        )}
        {limit && <Hint>{limit}</Hint>}
      </Flexbox>
      <Notes {...props} />
    </Pane>
  );
});

const Reference = memo<Pick<CustomerProps, 'customer' | 'target'>>(({ customer, target }) => {
  const [asking, setAsking] = useState(false);
  const [full, setFull] = useState<string>();

  return (
    <Flexbox gap={10}>
      <Facts>
        <Fact
          name={'Customer reference'}
          value={full ?? (customer.idMasked ? 'Hidden: it holds personal data' : customer.id)}
        />
      </Facts>
      {customer.idMasked &&
        !full &&
        (asking ? (
          <ReasonForm
            action={'Show it'}
            label={'Why do you need to see it?'}
            minLength={10}
            onCancel={() => setAsking(false)}
            onSubmit={async (reason) => setFull((await api.revealCustomer(target, reason)).id)}
          />
        ) : (
          <div>
            <Button size={'small'} onClick={() => setAsking(true)}>
              Show it in full
            </Button>
          </div>
        ))}
    </Flexbox>
  );
});

const Remembered = memo<CustomerProps>(({ customer, onChange, target }) => {
  const canWrite = useCan('customers:write');
  const [removing, setRemoving] = useState<string>();

  return (
    <Flexbox gap={12}>
      <Heading>What agents remember</Heading>
      {customer.facts.length === 0 && <Hint>Nothing about this customer.</Hint>}
      <ul {...stylex.props(styles.list)}>
        {customer.facts.map(({ addedBy, createdAt, id, text }) => (
          <li key={id}>
            <p {...stylex.props(styles.note)}>{text}</p>
            <Hint>
              Added by {addedBy}, {formatTime(createdAt)}
            </Hint>
            {canWrite &&
              (removing === id ? (
                <ReasonForm
                  danger
                  action={'Remove it'}
                  label={'Why should agents forget this?'}
                  minLength={5}
                  onCancel={() => setRemoving(undefined)}
                  onSubmit={async (reason) => {
                    await api.removeCustomerFact(target, id, reason);
                    onChange({
                      ...customer,
                      facts: customer.facts.filter((fact) => fact.id !== id),
                    });
                  }}
                />
              ) : (
                <Button
                  danger
                  aria-label={`Remove “${text}”`}
                  size={'small'}
                  type={'text'}
                  onClick={() => setRemoving(id)}
                >
                  Remove
                </Button>
              ))}
          </li>
        ))}
      </ul>
    </Flexbox>
  );
});

export const CustomerPanel = memo<CustomerProps & { onErased: () => void }>((props) => {
  const { customer, onErased, target } = props;
  const canErase = useCan('privacy:manage');
  return (
    <Flexbox gap={18}>
      <h2 {...stylex.props(styles.title)}>About this customer</h2>
      <Reference customer={customer} target={target} />
      <Facts>
        <Fact name={'Conversations'} value={customer.sessions} />
        <Fact
          name={`Passed to a person, last ${customer.windowDays} days`}
          value={customer.satisfaction.handedOff}
        />
        <Fact name={'Customer’s ratings'} value={ratingText(customer.satisfaction)} />
        <Fact name={'Name in the audit log'} value={customer.ref} />
      </Facts>
      <Remembered {...props} />
      {canErase && <CustomerData customer={customer} target={target} onErased={onErased} />}
    </Flexbox>
  );
});
