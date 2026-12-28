'use client';

import { Center, Empty, Flexbox, Segmented } from '@lobehub/ui';
import {
  CircleCheckIcon,
  HandIcon,
  InboxIcon,
  MailCheckIcon,
  MessageCircleIcon,
} from 'lucide-react';
import { memo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import Conversation from '@/northcx/shared/Conversation';
import { useAutomations, useCan, useQueue } from '@/northcx/shared/data';
import { agentName, countOf } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import type { QueueItem } from '@/northcx/shared/queue';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import DecisionPanel from './DecisionPanel';
import DraftPanel from './DraftPanel';

type Filter = 'done' | 'open';

const icon = (item: QueueItem) => {
  if (!item.open) return CircleCheckIcon;
  return { approval: HandIcon, draft: MailCheckIcon, handoff: MessageCircleIcon }[item.kind];
};

const InboxView = memo(() => {
  const { error, items, refresh } = useQueue();
  const [params, setParams] = useSearchParams();
  const canReply = useCan('handoffs:resolve');
  const waiting = useAutomations().data?.waiting.length ?? 0;
  const [filter, setFilter] = useState<Filter>('open');

  if (error && !items) return <LoadError error={error} onRetry={refresh} />;
  if (!items) return <Loading debugId={'NorthCXInbox'} />;

  const open = items.filter((item) => item.open);
  const shown = filter === 'open' ? open : items.filter((item) => !item.open);
  const chosen = items.find((item) => item.id === params.get('item'));
  const selected = chosen ?? shown[0];
  const select = (id?: string) => setParams(id ? { item: id } : {}, { replace: true });

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={selected?.id}
      listLabel={'Queue'}
      panelLabel={'Decision'}
      title={agentName(selected?.agentId)}
      list={
        <>
          {waiting > 0 && filter === 'open' && (
            <ListNote>
              <Link to={'/automations'}>
                {countOf(waiting, 'automation')} {waiting === 1 ? 'waits' : 'wait'} for an answer
              </Link>
            </ListNote>
          )}
          {shown.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={filter === 'open' ? CircleCheckIcon : InboxIcon}
                title={filter === 'open' ? 'Nothing needs you' : 'Nothing finished yet'}
                description={
                  filter === 'open'
                    ? 'When an agent needs a decision or wrote a reply for you to check, or a customer asks for a person, it appears here.'
                    : 'Decisions and finished conversations appear here.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {shown.map((item) => (
                <Row
                  actor={item.open ? 'person' : 'neutral'}
                  at={item.at}
                  icon={icon(item)}
                  key={item.id}
                  selected={item.id === selected?.id}
                  title={item.title}
                  onSelect={() => select(item.id)}
                >
                  {item.detail && <RowMeta>{item.detail}</RowMeta>}
                  {item.reason && <RowMeta>{item.reason}</RowMeta>}
                </Row>
              ))}
            </Rows>
          )}
        </>
      }
      panel={
        selected &&
        (selected.kind === 'draft' ? (
          <DraftPanel item={selected} key={selected.id} onDone={refresh} />
        ) : (
          <DecisionPanel item={selected} onDone={refresh} />
        ))
      }
      tools={
        <Segmented
          block
          value={filter}
          options={[
            { label: `Needs you (${open.length})`, value: 'open' },
            { label: `Done (${items.length - open.length})`, value: 'done' },
          ]}
          onChange={(value) => {
            setFilter(value as Filter);
            select();
          }}
        />
      }
      onBack={() => select()}
    >
      {selected && (
        <Conversation
          sessionId={selected.sessionId}
          replyTo={
            canReply && selected.open && selected.kind === 'handoff' ? selected.id : undefined
          }
        />
      )}
    </SplitView>
  );
});

const Inbox = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Inbox</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <InboxView />
    </ConnectGate>
  </Flexbox>
));

export default Inbox;
