'use client';

import { Button, Flexbox, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, useEffect, useRef, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';

import { sharedApi } from './api';
import { useConversation } from './data';
import { humanize } from './format';
import LoadError from './LoadError';

const styles = stylex.create({
  agent: { backgroundColor: 'var(--ncx-agent-bg)' },
  agentLabel: { color: 'var(--ncx-agent)' },
  bubble: {
    borderRadius: '14px',
    paddingBlock: '10px',
    paddingInline: '14px',
    fontSize: '15px',
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
  },
  composer: {
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: cssVar.colorBorderSecondary,
    padding: '16px',
  },
  customer: { backgroundColor: cssVar.colorFillTertiary },
  customerLabel: { color: cssVar.colorTextSecondary },
  draft: {
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: 'var(--ncx-agent)',
  },
  end: { alignSelf: 'flex-end' },
  hint: { fontSize: '13px', color: cssVar.colorTextSecondary },
  label: { marginBlockEnd: '4px', fontSize: '13px', fontWeight: 600 },
  list: {
    overflowY: 'auto',
    display: 'flex',
    flex: '1',
    flexDirection: 'column',
    gap: '16px',
    minHeight: '160px',
    paddingBlock: '20px',
    paddingInline: '20px',
  },
  message: { maxWidth: '78%' },
  person: { backgroundColor: 'var(--ncx-person-bg)' },
  platform: {
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: cssVar.colorBorder,
    fontSize: '14px',
    color: cssVar.colorTextSecondary,
  },
  personLabel: { color: 'var(--ncx-person)' },
});

const SPEAKERS = {
  agent: { bubble: styles.agent, end: true, label: styles.agentLabel, name: 'AI agent' },
  customer: { bubble: styles.customer, end: false, label: styles.customerLabel, name: 'Customer' },
  draft: {
    bubble: styles.draft,
    end: true,
    label: styles.agentLabel,
    name: 'AI agent’s draft, not sent',
  },
  platform: {
    bubble: styles.platform,
    end: false,
    label: styles.customerLabel,
    name: 'Automatic note to the agent',
  },
  person: { bubble: styles.person, end: true, label: styles.personLabel, name: 'Your team' },
};

interface ConversationProps {
  /** Set while a person is handling the conversation, so they can write to the customer. */
  replyTo?: string;
  sessionId: string;
}

const Conversation = memo<ConversationProps>(({ replyTo, sessionId }) => {
  const { data, error, mutate } = useConversation(sessionId);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const count = data?.transcript.length ?? 0;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [count]);

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXConversation'} />;

  const send = async () => {
    if (!replyTo || !text.trim()) return;
    setSending(true);
    try {
      await sharedApi.reply(replyTo, text);
      setText('');
      await mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div aria-label={'Conversation'} ref={listRef} role={'log'} {...stylex.props(styles.list)}>
        {data.transcript.map((message, index) => {
          const speaker = SPEAKERS[message.from as keyof typeof SPEAKERS];
          return (
            <div key={index} {...stylex.props(styles.message, speaker?.end && styles.end)}>
              <div {...stylex.props(styles.label, speaker?.label)}>
                {speaker?.name ?? humanize(message.from)}
              </div>
              <div {...stylex.props(styles.bubble, speaker?.bubble ?? styles.customer)}>
                {message.text}
              </div>
            </div>
          );
        })}
      </div>
      {replyTo && (
        <Flexbox gap={10} {...stylex.props(styles.composer)}>
          <TextArea
            aria-label={'Reply to the customer'}
            autoSize={{ maxRows: 8, minRows: 2 }}
            maxLength={2000}
            placeholder={'Write to the customer'}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Flexbox horizontal align={'center'} gap={12} justify={'space-between'}>
            <span {...stylex.props(styles.hint)}>The customer sees this as a person’s reply.</span>
            <Button disabled={!text.trim()} loading={sending} type={'primary'} onClick={send}>
              Send reply
            </Button>
          </Flexbox>
        </Flexbox>
      )}
    </>
  );
});

export default Conversation;
