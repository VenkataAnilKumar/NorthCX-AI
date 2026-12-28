'use client';

import { Button, Center, Empty, Flexbox, Segmented } from '@lobehub/ui';
import type { NorthCXReviewItem } from '@northcx/types';
import { CircleCheckIcon, ClipboardCheckIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import Conversation from '@/northcx/shared/Conversation';
import { useCan, useCustomerAgents } from '@/northcx/shared/data';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { agentName, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { CoachingPage } from './CoachingNotes';
import { useReviewQueue } from './data';
import QualityResults from './QualityResults';
import ReviewPanel from './ReviewPanel';
import Scorecard from './Scorecard';
import { reasonsText } from './utils';

const ALL = 'all';
const DEFAULT_DAYS = 7;
const PERIODS = [
  { label: 'Last 7 days', value: '7' },
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
];

/** What can fill the space beside the list, other than a conversation. */
const PAGES = { coaching: 'Coaching notes', results: 'Results', scorecard: 'Scorecard' };
type Page = keyof typeof PAGES;

const QualityView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canReview = useCan('reviews:write');
  const { data: agents } = useCustomerAgents();
  const agentId = params.get('agent') ?? undefined;
  const reviewed = params.get('view') === 'reviewed';
  const wantedDays = params.get('days') ?? '';
  const days = PERIODS.some(({ value }) => value === wantedDays)
    ? Number(wantedDays)
    : DEFAULT_DAYS;
  const [last, setLast] = useState<NorthCXReviewItem>();
  const { data, error, isValidating, mutate } = useReviewQueue({ agentId, days, reviewed });

  /** Sets what is given, and closes whatever is open unless that is given too. */
  const go = (change: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const name of ['id', 'show']) next.delete(name);
        for (const [name, value] of Object.entries(change)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true },
    );
  const open = (id: string) => go({ id });

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXQuality'} />;

  // While another view loads, the list still holds the last one.
  const items = data.items.filter(({ review }) => !!review === reviewed);
  const show = params.get('show') ?? '';
  const page =
    Object.hasOwn(PAGES, show) && (show !== 'coaching' || canReview) ? (show as Page) : undefined;
  const chosen = params.get('id') ?? undefined;
  const sessionId = page ? undefined : (chosen ?? items[0]?.sessionId);
  const listed = items.find((item) => item.sessionId === sessionId);
  // A conversation leaves the list once it is reviewed, but stays open.
  if (listed && listed !== last) setLast(listed);
  const selected = listed ?? (last?.sessionId === sessionId ? last : undefined);
  const next = items.find((item) => item.sessionId !== sessionId);

  return (
    <SplitView
      chosen={!!(page ?? chosen)}
      itemKey={page ?? sessionId}
      listLabel={'Conversations to review'}
      panelLabel={'Review'}
      title={page ? PAGES[page] : agentName(selected?.agentId)}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {items.length === 0 && isValidating && <Loading debugId={'NorthCXQualityList'} />}
          {items.length === 0 && !isValidating && (
            <Center flex={1} padding={24}>
              <Empty
                icon={reviewed ? ClipboardCheckIcon : CircleCheckIcon}
                title={reviewed ? 'Nothing reviewed yet' : 'Nothing to review'}
                description={
                  reviewed
                    ? 'Conversations your team has reviewed appear here.'
                    : 'Conversations that went wrong or to a person appear here, with a few ordinary ones.'
                }
              />
            </Center>
          )}
          {items.length > 0 && (
            <Rows>
              {items.map((item) => (
                <Row
                  actor={item.review ? 'neutral' : 'person'}
                  at={item.endedAt}
                  icon={ClipboardCheckIcon}
                  key={item.sessionId}
                  selected={item.sessionId === sessionId}
                  title={item.firstMessage || 'No message'}
                  onSelect={() => open(item.sessionId)}
                >
                  {item.review ? (
                    <RowMeta>
                      {item.review.verdict === 'correct' ? 'Right' : 'Wrong'}, says{' '}
                      {item.review.reviewer}
                    </RowMeta>
                  ) : (
                    <RowMeta>{reasonsText(item.reasons)}</RowMeta>
                  )}
                </Row>
              ))}
            </Rows>
          )}
          {data.more && (
            <ListNote>
              {reviewed
                ? 'There are many conversations, so some reviews may be missing here. Choose an agent or a shorter period.'
                : 'These need a look most. More appear as you review them.'}
            </ListNote>
          )}
        </>
      }
      panel={
        sessionId && (
          <ReviewPanel
            reasons={selected?.reasons}
            sessionId={sessionId}
            title={selected?.agentId}
            onNext={!reviewed && next ? () => open(next.sessionId) : undefined}
            onReviewed={() => mutate()}
            onStart={() => sessionId !== chosen && open(sessionId)}
          />
        )
      }
      tools={
        <Flexbox gap={8}>
          <Flexbox horizontal gap={8} wrap={'wrap'}>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'results' })}>
              Results
            </Button>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'scorecard' })}>
              Scorecard
            </Button>
            {canReview && (
              <Button style={{ flex: 1 }} onClick={() => go({ show: 'coaching' })}>
                Notes
              </Button>
            )}
          </Flexbox>
          <Segmented
            block
            value={reviewed ? 'reviewed' : 'open'}
            options={[
              { label: 'To review', value: 'open' },
              { label: 'Reviewed', value: 'reviewed' },
            ]}
            onChange={(value) => go({ view: value === 'reviewed' ? 'reviewed' : undefined })}
          />
          <Flexbox horizontal gap={8}>
            <FilterSelect
              name={'Agent'}
              value={agentId ?? ALL}
              options={[
                { label: 'Every agent', value: ALL },
                ...(agents ?? []).map(({ id }) => ({ label: humanize(id), value: id })),
              ]}
              onChange={(value) =>
                go({ agent: value === ALL ? undefined : String(value), show: page })
              }
            />
            <FilterSelect
              name={'Period'}
              options={PERIODS}
              value={String(days)}
              onChange={(value) => go({ days: String(value), show: page })}
            />
          </Flexbox>
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {page === 'results' && <QualityResults days={days} onOpen={open} />}
      {page === 'scorecard' && <Scorecard onChanged={() => mutate()} />}
      {page === 'coaching' && <CoachingPage onOpen={open} />}
      {sessionId && <Conversation sessionId={sessionId} />}
    </SplitView>
  );
});

const Quality = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Quality</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <QualityView />
    </ConnectGate>
  </Flexbox>
));

export default Quality;
