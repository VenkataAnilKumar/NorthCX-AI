'use client';

import { Flexbox } from '@lobehub/ui';
import type { NorthCXCosts } from '@northcx/types';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan } from '@/northcx/shared/data';
import { DayChart } from '@/northcx/shared/DayChart';
import { axisTop, dayName, moneyTop, PERIODS } from '@/northcx/shared/days';
import { Figure, Figures } from '@/northcx/shared/Figure';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { FormError, Heading, Hint } from '@/northcx/shared/Form';
import { agentName, countOf } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { PageTitle } from '@/northcx/shared/SplitView';
import { Table } from '@/northcx/shared/Table';
import { AsTable, Columns, WidePage } from '@/northcx/shared/WidePage';

import { useCosts } from './data';
import { Limits } from './Limits';
import { Prices } from './Prices';
import {
  costTick,
  daysOf,
  formatCost,
  limitReached,
  modelName,
  purposeName,
  withoutPrice,
} from './utils';

const DEFAULT_PERIOD = 30;

const Today = ({ costs }: { costs: NorthCXCosts }) => {
  const { currency, days, limits, today, totals } = costs;
  const missing = withoutPrice(costs);
  return (
    <Flexbox gap={14}>
      <FormError>
        {limitReached(costs) &&
          'Today’s limit is used up. Agents have stopped answering, and new messages go to a person until midnight UTC. An admin can raise the limit below.'}
      </FormError>
      <Figures>
        <Figure
          name={'Spent today'}
          value={formatCost(today.cost, currency)}
          detail={
            limits.dailyMoneyLimit === null
              ? 'No daily limit'
              : `Limit ${formatCost(limits.dailyMoneyLimit, currency)}`
          }
        />
        <Figure
          name={'Tokens today'}
          value={today.tokens.toLocaleString()}
          detail={
            limits.dailyTokenLimit === null
              ? 'No daily limit'
              : `Limit ${limits.dailyTokenLimit.toLocaleString()}`
          }
        />
        <Figure
          detail={`${totals.tokens.toLocaleString()} tokens`}
          name={`Spent in the last ${days} days`}
          value={formatCost(totals.cost, currency)}
        />
      </Figures>
      {missing.length > 0 && (
        <Hint>
          {`${countOf(missing.length, 'model')} without a price in ${currency}: ${missing.map(modelName).join(', ')}. What they do counts as zero, so the real cost is higher.`}
        </Hint>
      )}
      <Hint>Days start at midnight UTC. Your provider’s bill is what you really pay.</Hint>
    </Flexbox>
  );
};

const Days = ({ costs }: { costs: NorthCXCosts }) => {
  const { currency, totals } = costs;
  const days = daysOf(costs);
  const money = totals.cost > 0;
  const name = money ? 'Spent each day' : 'Tokens each day';
  return (
    <Flexbox gap={14}>
      <Heading>{name}</Heading>
      <DayChart
        format={money ? (value) => costTick(value, currency) : undefined}
        name={name}
        topOf={money ? moneyTop : axisTop}
        days={days.map(({ cost, start, tokens }) => ({
          start,
          text: money ? formatCost(cost, currency) : `${tokens.toLocaleString()} tokens`,
          value: money ? cost : tokens,
        }))}
      />
      <AsTable>
        <Table
          columns={['Day', 'Spent', 'Tokens']}
          name={`${name}, as a table`}
          rows={days
            .filter(({ tokens }) => tokens > 0)
            .map(({ cost, start, tokens }) => ({
              key: String(start),
              values: [dayName(start, 'long'), formatCost(cost, currency), tokens.toLocaleString()],
            }))}
        />
        <Hint>Days without use are left out.</Hint>
      </AsTable>
    </Flexbox>
  );
};

interface UsedProps {
  currency: string;
  label: string;
  name: string;
  note?: string;
  rows: { cost: number; key: string; name: string; tokens: number }[];
}

const Used = ({ currency, label, name, note, rows }: UsedProps) =>
  rows.length > 0 && (
    <Flexbox gap={10}>
      <Heading>{name}</Heading>
      <Table
        columns={[label, 'Spent', 'Tokens']}
        name={name}
        rows={rows.map(({ cost, key, name, tokens }) => ({
          key,
          values: [name, formatCost(cost, currency), tokens.toLocaleString()],
        }))}
      />
      {note && <Hint>{note}</Hint>}
    </Flexbox>
  );

const Costed = memo<{ costs: NorthCXCosts; onChanged: () => Promise<unknown> }>(
  ({ costs, onChanged }) => {
    const canChange = useCan('keys:manage');
    const { byAgent, byModel, byTeam, byUse, currency, limits, prices, totals } = costs;
    const named = (rows: typeof byModel, label: (name: string) => string) =>
      rows.map((row) => ({ ...row, key: row.name, name: label(row.name) }));
    return (
      <>
        <Today costs={costs} />
        {totals.tokens === 0 ? (
          <Hint>No AI model was used in this period.</Hint>
        ) : (
          <>
            <Days costs={costs} />
            <Columns>
              <Used
                currency={currency}
                label={'Agent'}
                name={'By agent'}
                note={'Includes the safety checks and summaries during its conversations.'}
                rows={byAgent.map((row) => ({
                  ...row,
                  key: row.agent,
                  name: agentName(row.agent),
                }))}
              />
              <Used
                currency={currency}
                label={'Used for'}
                name={'Everything else'}
                rows={named(byUse, purposeName)}
              />
              <Used
                currency={currency}
                label={'Model'}
                name={'By model'}
                rows={named(byModel, modelName)}
              />
              <Used
                currency={currency}
                label={'Team'}
                name={'Staff use, by team'}
                rows={named(byTeam, (team) => (team === '(no team)' ? 'No team' : team))}
              />
            </Columns>
          </>
        )}
        <Columns>
          {canChange && (
            <Limits
              currency={currency}
              key={`${currency} ${JSON.stringify(limits)}`}
              limits={limits}
              today={costs.today}
              onChanged={onChanged}
            />
          )}
          <Prices canChange={canChange} prices={prices} onChanged={onChanged} />
        </Columns>
      </>
    );
  },
);

const CostsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get('days'));
  const period = PERIODS.includes(asked) ? asked : DEFAULT_PERIOD;
  const { data, error, isLoading, mutate } = useCosts(period);

  return (
    <WidePage
      updating={isLoading && !!data}
      filters={
        <FilterSelect
          name={'Period'}
          options={PERIODS.map((days) => ({ label: `Last ${days} days`, value: String(days) }))}
          value={String(period)}
          onChange={(value) => setParams({ days: String(value) }, { replace: true })}
        />
      }
    >
      {error && !data ? (
        <LoadError error={error} onRetry={() => mutate()} />
      ) : data ? (
        <Costed costs={data} onChanged={() => mutate()} />
      ) : (
        <Loading debugId={'NorthCXCosts'} />
      )}
    </WidePage>
  );
});

const Costs = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>AI costs</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <CostsView />
    </ConnectGate>
  </Flexbox>
));

export default Costs;
