'use client';

import { Button, confirmModal, Flexbox, Input, Tag, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXConversationSummary } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';
import { useNavigate } from 'react-router';

import { ActorTag } from '@/northcx/shared/actor';
import { customerPath } from '@/northcx/shared/customers';
import { forgetLoaded, useCan, useConversation, useQueue } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { formatTime, humanize } from '@/northcx/shared/format';
import { outcomeOf } from '@/northcx/shared/outcomes';

import { api } from './api';

const styles = stylex.create({
  label: { fontSize: '13px', color: cssVar.colorTextSecondary },
  title: { margin: 0, fontSize: '18px', fontWeight: 700, lineHeight: 1.3 },
});

interface TagsProps {
  onChanged: () => Promise<unknown>;
  onSelect: (tag: string) => void;
  sessionId: string;
  tags: string[];
}

const Tags = memo<TagsProps>(({ onChanged, onSelect, sessionId, tags }) => {
  const canTag = useCan('conversations:tag');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (!canTag && tags.length === 0) return null;

  const change = async (tag: string, on: boolean) => {
    setBusy(true);
    try {
      await api.tag(sessionId, tag, on);
      if (on) setText('');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      // Refresh after a failure too: a colleague may have changed the tags first.
      await onChanged();
      setBusy(false);
    }
  };
  // NorthCX takes lowercase tags without spaces.
  const tag = text.trim().toLowerCase().replaceAll(/\s+/g, '-');

  return (
    <Flexbox gap={8}>
      <span id={'conversation-tags'} {...stylex.props(styles.label)}>
        Tags
      </span>
      {tags.length > 0 && (
        <Flexbox horizontal gap={6} wrap={'wrap'}>
          {tags.map((name) => (
            <Tag
              closable={canTag && !busy}
              key={name}
              onClose={(e) => {
                e.preventDefault();
                void change(name, false);
              }}
            >
              <button
                title={`Show conversations tagged ${name}`}
                type={'button'}
                style={{
                  background: 'none',
                  border: 0,
                  color: 'inherit',
                  cursor: 'pointer',
                  font: 'inherit',
                  padding: 0,
                }}
                onClick={() => onSelect(name)}
              >
                {name}
              </button>
            </Tag>
          ))}
        </Flexbox>
      )}
      {canTag && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (tag) void change(tag, true);
          }}
        >
          <Flexbox horizontal gap={8}>
            <Input
              aria-label={'New tag'}
              maxLength={40}
              placeholder={'late-delivery'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button disabled={!tag} htmlType={'submit'} loading={busy}>
              Add tag
            </Button>
          </Flexbox>
        </form>
      )}
    </Flexbox>
  );
});

const IN_INBOX = {
  approval: 'Decide this in the Inbox',
  draft: 'Check the reply in the Inbox',
  handoff: 'Answer this in the Inbox',
};

interface ConversationPanelProps {
  onErased: () => void;
  onTagged: () => Promise<unknown>;
  onTagSelect: (tag: string) => void;
  sessionId: string;
  /** Absent when the conversation was opened by its address and the list does not hold it. */
  summary?: NorthCXConversationSummary;
}

const ConversationPanel = memo<ConversationPanelProps>(
  ({ onErased, onTagged, onTagSelect, sessionId, summary }) => {
    // The conversation beside this panel shows the loading and error states.
    const { data, mutate } = useConversation(sessionId);
    const navigate = useNavigate();
    const canOpenCustomer = useCan('customers:read');
    const canMakeTest = useCan('scenarios:write');
    const canErase = useCan('privacy:manage');
    const waiting = useQueue().items?.find((item) => item.open && item.sessionId === sessionId);
    if (!data) return null;

    const erase = () =>
      confirmModal({
        cancelText: 'Keep it',
        content:
          'This deletes its messages and files, the agent’s record of it, its review, and anything of it waiting in the Inbox. You cannot undo it. What agents remember about the customer stays: open the customer to delete that too.',
        okButtonProps: { danger: true },
        okText: 'Delete for good',
        onOk: async () => {
          try {
            await api.eraseConversation(sessionId);
          } catch (e) {
            toast.error((e as Error).message);
            return;
          }
          onErased();
          toast.success('The conversation is deleted.');
          await forgetLoaded();
        },
        title: 'Delete this conversation?',
      });
    const outcome = outcomeOf(
      summary ?? {
        handedOff: data.handoffs.length > 0,
        lastStatus: data.traces.at(-1)?.status ?? 'unknown',
      },
    );
    const started = data.traces[0]?.startedAt;
    const tools = [...new Set(data.traces.flatMap((trace) => trace.tools))];

    return (
      <Flexbox gap={18}>
        <Flexbox align={'flex-start'} gap={10}>
          <ActorTag actor={outcome.actor}>{outcome.label}</ActorTag>
          <h2 {...stylex.props(styles.title)}>About this conversation</h2>
        </Flexbox>
        {waiting && (
          <Button
            block
            type={'primary'}
            onClick={() => navigate(`/inbox?item=${encodeURIComponent(waiting.id)}`)}
          >
            {IN_INBOX[waiting.kind]}
          </Button>
        )}
        <Facts>
          {started && <Fact name={'Started'} value={formatTime(started)} />}
          {summary && <Fact name={'Last activity'} value={formatTime(summary.endedAt)} />}
          <Fact
            name={'Actions the agent used'}
            value={tools.length > 0 ? tools.map(humanize).join(', ') : 'None'}
          />
          {data.handoffs.map((handoff) => (
            <Fact
              key={handoff.id}
              name={`Passed to a person (${humanize(handoff.state).toLowerCase()})`}
              value={handoff.reason}
            />
          ))}
          {data.rating !== null && (
            <Fact name={'Customer’s rating'} value={`${data.rating} out of 5`} />
          )}
          {data.review && (
            <Fact
              name={`Reviewed by ${data.review.reviewer}`}
              value={
                data.review.verdict === 'correct' ? 'The agent was right' : 'Something was wrong'
              }
            />
          )}
        </Facts>
        {canOpenCustomer && (
          <Button block onClick={() => navigate(customerPath(sessionId))}>
            Open this customer
          </Button>
        )}
        <Button block onClick={() => navigate(`/quality?id=${encodeURIComponent(sessionId)}`)}>
          {data.review ? 'Open the review' : 'Review this conversation'}
        </Button>
        {canMakeTest && (
          <Button
            block
            onClick={() => navigate(`/simulations?show=new&from=${encodeURIComponent(sessionId)}`)}
          >
            Make a test from this
          </Button>
        )}
        <Tags
          sessionId={sessionId}
          tags={data.tags}
          onChanged={() => Promise.all([mutate(), onTagged()])}
          onSelect={onTagSelect}
        />
        {canErase && (
          <Button block danger onClick={erase}>
            Delete this conversation
          </Button>
        )}
      </Flexbox>
    );
  },
);

export default ConversationPanel;
