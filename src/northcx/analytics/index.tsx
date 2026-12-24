'use client';

import { Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXAnalytics } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCustomerAgents } from '@/northcx/shared/data';
import { Figure, Figures } from '@/northcx/shared/Figure';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { Heading, Hint } from '@/northcx/shared/Form';
import { agentName, formatRate, humanize, outOf, seconds } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { PageTitle } from '@/northcx/shared/SplitView';
import { Table } from '@/northcx/shared/Table';

import { useAnalytics } from './data';
import { DayChart } from './DayChart';
import { changeOf, dayName, PERIODS, points, ranked, reasonLabel } from './utils';

const ALL = 'all';
const DEFAULT_PERIOD = 30;

const styles = stylex.create({
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))',
    gap: '36px',
  },
  filters: { display: 'flex', gap: '8px', maxWidth: '460px' },
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '36px',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1080px',
    marginInline: 'auto',
    paddingBlockStart: '16px',
    paddingBlockEnd: '48px',
    paddingInline: '24px',
  },
  scroll: { flex: '1', overflowY: 'auto', minHeight: 0 },
  summary: { cursor: 'pointer', fontSize: '14px', color: cssVar.colorTextSecondary },
  updating: { opacity: 0.55 },
});

const Main = ({
  period: days,
  previous,
  summary,
}: Pick<NorthCXAnalytics, 'previous' | 'summary'> & { period: number }) => {
  const {
    approvalRate,
    containmentRate,
    conversations,
    latencySeconds,
    resolutionFirm,
    satisfaction,
  } = summary;
  const rate = { days, format: points };
  return (
    <Flexbox gap={14}>
      <Figures>
        <Figure
          // With none at all before, NorthCX was probably not in use yet.
          name={'Conversations'}
          value={conversations.toLocaleString()}
          change={changeOf(conversations, previous.conversations || null, {
            days,
            words: ['more', 'fewer'],
          })}
        />
        <Figure
          detail={resolutionFirm.denominator ? outOf(resolutionFirm) : 'Too early to tell'}
          name={'Solved by the agent'}
          value={formatRate(resolutionFirm)}
          change={changeOf(resolutionFirm.value, previous.resolutionFirm.value, {
            ...rate,
            better: 'higher',
          })}
        />
        <Figure
          detail={outOf(containmentRate)}
          name={'Not handed to a person'}
          value={formatRate(containmentRate)}
          change={changeOf(containmentRate.value, previous.containmentRate.value, {
            ...rate,
            better: 'higher',
          })}
        />
        <Figure
          detail={`${satisfaction.responses} ${satisfaction.responses === 1 ? 'rating' : 'ratings'}`}
          name={'Customer rating, out of 5'}
          value={satisfaction.average?.toFixed(1) ?? 'No data'}
          change={changeOf(satisfaction.average, previous.satisfaction.average, {
            better: 'higher',
            days,
            format: (size) => size.toFixed(1),
          })}
        />
        <Figure
          change={changeOf(approvalRate.value, previous.approvalRate.value, rate)}
          detail={`${outOf(approvalRate)} replies`}
          name={'Waited for approval'}
          value={formatRate(approvalRate)}
        />
        <Figure
          name={'Usual time to answer'}
          value={latencySeconds.p50 === null ? 'No data' : seconds(latencySeconds.p50)}
          change={changeOf(latencySeconds.p50, previous.latencySeconds.p50, {
            better: 'lower',
            days,
            format: seconds,
            words: ['slower', 'faster'],
          })}
          detail={
            latencySeconds.p95 === null
              ? undefined
              : `The slowest 1 in 20 took ${seconds(latencySeconds.p95)} or more`
          }
        />
      </Figures>
      <Hint>
        “Solved” means the agent answered, nobody had to step in, and the customer did not come back
        within {resolutionFirm.windowDays} days. Newer conversations are not counted yet. NorthCX
        cannot tell when a customer it does not know comes back, so the real figure can be lower.
        {summary.truncated &&
          ' There were too many conversations to count them all, so these figures cover only some of them.'}
      </Hint>
    </Flexbox>
  );
};

const Days = ({ days }: Pick<NorthCXAnalytics, 'days'>) => (
  <Flexbox gap={14}>
    <Heading>Conversations each day</Heading>
    <DayChart days={days} />
    <details>
      <summary {...stylex.props(styles.summary)}>Show as a table</summary>
      <Table
        columns={['Day', 'Conversations', 'Answers that failed']}
        name={'Conversations each day, as a table'}
        rows={days
          .filter((day) => day.turns > 0)
          .map((day) => ({
            key: String(day.start),
            values: [dayName(day, 'long'), day.conversations, day.errors],
          }))}
      />
      <Hint>Days with no conversations are left out. Days start at midnight UTC.</Hint>
    </details>
  </Flexbox>
);

interface CountsProps {
  columns: string[];
  counts: Record<string, number>;
  empty: string;
  label: (name: string) => string;
  /** A second number for each row. */
  more?: Record<string, number>;
  name: string;
}

const Counts = ({ columns, counts, empty, label, more, name }: CountsProps) => (
  <Flexbox gap={10}>
    <Heading>{name}</Heading>
    {Object.keys(counts).length === 0 ? (
      <Hint>{empty}</Hint>
    ) : (
      <Table
        columns={columns}
        name={name}
        rows={ranked(counts).map(([key, count]) => ({
          key,
          values: [label(key), count, ...(more ? [more[key] ?? 0] : [])],
        }))}
      />
    )}
  </Flexbox>
);

const Gaps = ({ gaps }: Pick<NorthCXAnalytics, 'gaps'>) => (
  <Flexbox gap={14}>
    <Heading>What agents could not answer</Heading>
    {gaps.unansweredSearches.length + gaps.messagesBeforeHandoff.length === 0 ? (
      <Hint>Nothing was recorded in this period.</Hint>
    ) : (
      <div {...stylex.props(styles.columns)}>
        {gaps.unansweredSearches.length > 0 && (
          <Flexbox gap={10}>
            <Hint>
              Searches that found nothing in <Link to={'/knowledge'}>Knowledge</Link>. Adding a
              document about them helps.
            </Hint>
            <Table
              columns={['Searched for', 'Times']}
              name={'Searches that found nothing'}
              rows={gaps.unansweredSearches.map(({ count, query }) => ({
                key: query,
                values: [query, count],
              }))}
            />
          </Flexbox>
        )}
        {gaps.messagesBeforeHandoff.length > 0 && (
          <Flexbox gap={10}>
            <Hint>
              What customers wrote before the agent passed them on. Personal data is hidden.
            </Hint>
            <Table
              columns={['Message', 'Times']}
              name={'Messages before a person took over'}
              rows={gaps.messagesBeforeHandoff.map(({ count, message }) => ({
                key: message,
                values: [message, count],
              }))}
            />
          </Flexbox>
        )}
      </div>
    )}
  </Flexbox>
);

const Figured = memo<NorthCXAnalytics & { agentId?: string; period: number }>(
  ({ agentId, period, ...data }) => {
    const { estimatedCost, handoffs, guardrails, tokens, tools } = data.summary;
    const handedOff = new URLSearchParams({ days: String(period), outcome: 'person' });
    if (agentId) handedOff.set('agent', agentId);
    return (
      <>
        <Main period={period} previous={data.previous} summary={data.summary} />
        <Days days={data.days} />
        <div {...stylex.props(styles.columns)}>
          <Flexbox gap={10}>
            <Counts
              columns={['Reason', 'Times']}
              counts={handoffs.byTrigger}
              empty={'No conversation went to a person in this period.'}
              label={reasonLabel}
              name={'Why conversations went to a person'}
            />
            {handoffs.total > 0 && (
              <Link to={`/conversations?${handedOff}`}>See these conversations</Link>
            )}
          </Flexbox>
          <Counts
            columns={['Action', 'Used', 'Failed']}
            counts={tools.used}
            empty={'Agents used no actions in this period.'}
            label={humanize}
            more={tools.errors}
            name={'What agents did'}
          />
          <Counts
            columns={['Safety check', 'Times']}
            counts={guardrails}
            empty={'No safety check had to step in.'}
            label={humanize}
            name={'Safety checks that stepped in'}
          />
          <Flexbox gap={10}>
            <Heading>Use of the AI model</Heading>
            <Table
              columns={['', 'This period']}
              name={'Use of the AI model'}
              rows={[
                {
                  key: 'calls',
                  values: ['Times it was asked', tokens.modelCalls.toLocaleString()],
                },
                { key: 'tokens', values: ['Tokens', tokens.total.toLocaleString()] },
                ...(estimatedCost
                  ? [{ key: 'cost', values: ['Estimated cost', estimatedCost.amount.toFixed(2)] }]
                  : []),
              ]}
            />
          </Flexbox>
        </div>
        <Gaps gaps={data.gaps} />
      </>
    );
  },
);

const AnalyticsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get('days'));
  const period = PERIODS.includes(asked) ? asked : DEFAULT_PERIOD;
  const agentId = params.get('agent') ?? undefined;
  const { data: agents } = useCustomerAgents();
  const { data, error, isLoading, mutate } = useAnalytics(period, agentId);

  const set = (name: string, value?: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  return (
    <div {...stylex.props(styles.scroll)}>
      <div {...stylex.props(styles.page)}>
        <div {...stylex.props(styles.filters)}>
          <FilterSelect
            name={'Period'}
            options={PERIODS.map((days) => ({ label: `Last ${days} days`, value: String(days) }))}
            value={String(period)}
            onChange={(value) => set('days', String(value))}
          />
          <FilterSelect
            name={'Agent'}
            value={agentId ?? ALL}
            options={[
              { label: 'Every agent', value: ALL },
              ...(agents ?? []).map(({ id }) => ({ label: agentName(id), value: id })),
            ]}
            onChange={(value) => set('agent', value === ALL ? undefined : String(value))}
          />
        </div>
        {error && !isLoading ? (
          <LoadError error={error} onRetry={() => mutate()} />
        ) : data ? (
          <Flexbox aria-busy={isLoading} gap={36} {...stylex.props(isLoading && styles.updating)}>
            <Figured agentId={agentId} period={period} {...data} />
          </Flexbox>
        ) : (
          <Loading debugId={'NorthCXAnalytics'} />
        )}
      </div>
    </div>
  );
});

const Analytics = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Analytics</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <AnalyticsView />
    </ConnectGate>
  </Flexbox>
));

export default Analytics;
