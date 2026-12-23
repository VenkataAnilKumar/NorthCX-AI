'use client';

import type { NorthCXConversationSummary } from '@lobechat/types';
import { Button, Center, Empty, Flexbox, SearchBar, Select, type SelectProps } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { useDebounceFn } from 'ahooks';
import {
  BotIcon,
  CircleAlertIcon,
  HandIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  XIcon,
} from 'lucide-react';
import { memo, useState } from 'react';
import { useSearchParams } from 'react-router';

import Loading from '@/components/Loading/BrandTextLoading';
import NavHeader from '@/features/NavHeader';

import ConnectGate, { AccessButton } from './ConnectGate';
import Conversation from './Conversation';
import ConversationPanel from './ConversationPanel';
import { useConversations, useCustomerAgents } from './data';
import { agentName, DEFAULT_DAYS, filterFrom, humanize, outcomeOf, OUTCOMES } from './format';
import LoadError from './LoadError';
import { PageTitle, Row, RowMeta, Rows, SplitView } from './SplitView';

const styles = stylex.create({
  filter: { display: 'block', flex: '1', minWidth: 0, position: 'relative' },
  filterName: {
    clipPath: 'inset(50%)',
    overflow: 'hidden',
    position: 'absolute',
    width: '1px',
    height: '1px',
    whiteSpace: 'nowrap',
  },
  note: {
    margin: 0,
    paddingBlock: '12px',
    paddingInline: '20px',
    fontSize: '13px',
    color: cssVar.colorTextSecondary,
  },
});

/** The library's Select drops `aria-label`, so its name comes from a label around it. */
const FilterSelect = ({ name, ...props }: SelectProps & { name: string }) => (
  <label {...stylex.props(styles.filter)}>
    <span {...stylex.props(styles.filterName)}>{name}</span>
    <Select {...props} style={{ width: '100%' }} />
  </label>
);

const ALL = 'all';
const PERIODS = [
  { label: 'Last 7 days', value: '7' },
  { label: `Last ${DEFAULT_DAYS} days`, value: String(DEFAULT_DAYS) },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last year', value: '365' },
];

const iconOf = (conversation: NorthCXConversationSummary) => {
  const outcome = outcomeOf(conversation);
  if (outcome === OUTCOMES.failed) return CircleAlertIcon;
  if (outcome === OUTCOMES.approval) return HandIcon;
  return outcome.actor === 'person' ? MessageCircleIcon : BotIcon;
};

const ConversationsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const filter = filterFrom(params);
  const { data, error, mutate } = useConversations(filter);
  const { data: agents } = useCustomerAgents();
  const [text, setText] = useState(params.get('q') ?? '');

  /** Any change but opening a conversation goes back to the list. */
  const set = (name: string, value?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (name !== 'id') next.delete('id');
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  const { run: search } = useDebounceFn((q: string) => set('q', q.trim()), { wait: 400 });

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXConversations'} />;

  const { conversations, more } = data;
  const chosen = params.get('id');
  const selected = chosen
    ? conversations.find(({ sessionId }) => sessionId === chosen)
    : conversations[0];
  const sessionId = chosen ?? selected?.sessionId;
  const narrowed = ['agent', 'outcome', 'q', 'tag'].some((name) => params.has(name));

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={sessionId}
      listLabel={'Conversations'}
      panelLabel={'About this conversation'}
      title={agentName(selected?.agentId)}
      list={
        <>
          {error && (
            <p role={'alert'} {...stylex.props(styles.note)}>
              This list could not be updated: {error.message}
            </p>
          )}
          {conversations.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={MessagesSquareIcon}
                title={narrowed ? 'No conversations match' : 'No conversations yet'}
                description={
                  narrowed
                    ? 'Try fewer words, another filter or a longer period.'
                    : 'When a customer writes to one of your agents, the conversation appears here.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {conversations.map((conversation) => (
                <Row
                  actor={outcomeOf(conversation).actor}
                  at={conversation.endedAt}
                  icon={iconOf(conversation)}
                  key={conversation.sessionId}
                  selected={conversation.sessionId === sessionId}
                  title={conversation.firstMessage || 'No message'}
                  onSelect={() => set('id', conversation.sessionId)}
                >
                  <RowMeta>{outcomeOf(conversation).label}</RowMeta>
                  {conversation.tags.length > 0 && (
                    <RowMeta>Tags: {conversation.tags.join(', ')}</RowMeta>
                  )}
                </Row>
              ))}
            </Rows>
          )}
          {more && (
            <p {...stylex.props(styles.note)}>
              These are the newest {conversations.length}. Narrow the search to find others.
            </p>
          )}
        </>
      }
      panel={
        sessionId && (
          <ConversationPanel
            sessionId={sessionId}
            summary={selected}
            onTagSelect={(tag) => set('tag', tag)}
            onTagged={() => mutate()}
          />
        )
      }
      tools={
        <Flexbox gap={8}>
          <SearchBar
            allowClear
            aria-label={'Search conversations'}
            maxLength={200}
            placeholder={'Search what was said'}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              search(e.target.value);
            }}
          />
          <FilterSelect
            name={'Outcome'}
            value={params.get('outcome') ?? ALL}
            options={[
              { label: 'Every outcome', value: ALL },
              ...Object.entries(OUTCOMES).map(([value, { label }]) => ({ label, value })),
            ]}
            onChange={(value) => set('outcome', value === ALL ? undefined : String(value))}
          />
          <Flexbox horizontal gap={8}>
            <FilterSelect
              name={'Agent'}
              value={filter.agentId ?? ALL}
              options={[
                { label: 'Every agent', value: ALL },
                ...(agents ?? []).map(({ id }) => ({ label: humanize(id), value: id })),
              ]}
              onChange={(value) => set('agent', value === ALL ? undefined : String(value))}
            />
            <FilterSelect
              name={'Period'}
              options={PERIODS}
              value={String(filter.days)}
              onChange={(value) => set('days', String(value))}
            />
          </Flexbox>
          {filter.tag && (
            <Button
              aria-label={`Tagged ${filter.tag}. Show every tag`}
              icon={XIcon}
              onClick={() => set('tag')}
            >
              Tagged {filter.tag}
            </Button>
          )}
        </Flexbox>
      }
      onBack={() => set('id')}
    >
      {sessionId && <Conversation sessionId={sessionId} />}
    </SplitView>
  );
});

const Conversations = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Conversations</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <ConversationsView />
    </ConnectGate>
  </Flexbox>
));

export default Conversations;
