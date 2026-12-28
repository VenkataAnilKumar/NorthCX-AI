'use client';

import { Flexbox } from '@lobehub/ui';
import type { NorthCXAlerts } from '@northcx/types';
import { memo } from 'react';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Heading, Hint } from '@/northcx/shared/Form';
import { formatAgo, formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { PageTitle } from '@/northcx/shared/SplitView';
import { Table } from '@/northcx/shared/Table';
import { Columns, WidePage } from '@/northcx/shared/WidePage';

import { useAlerts } from './data';
import { Emails } from './Emails';
import { Rules } from './Rules';
import { toldOf } from './utils';

const Now = ({ alerts: { active, lastRun } }: { alerts: NorthCXAlerts }) => (
  <Flexbox gap={14}>
    <Heading>Needs attention now</Heading>
    {active.length === 0 ? (
      <Hint>Nothing. NorthCX looks at the figures every minute.</Hint>
    ) : (
      <Facts>
        {active.map(({ advice, detail, rule, since, title }) => (
          <Fact
            key={rule}
            name={`Since ${formatTime(since)}`}
            value={
              <Flexbox gap={4}>
                {title}
                <Hint>{`${detail} ${advice}`}</Hint>
              </Flexbox>
            }
          />
        ))}
      </Facts>
    )}
    {lastRun && <Hint>{`Last look: ${formatTime(lastRun)}`}</Hint>}
  </Flexbox>
);

const Lately = ({ recent }: Pick<NorthCXAlerts, 'recent'>) => (
  <Flexbox gap={14}>
    <Heading>Lately</Heading>
    {recent.length === 0 ? (
      <Hint>No alert has been raised yet.</Hint>
    ) : (
      <Table
        columns={['What happened', 'Who was told', 'When']}
        name={'Alerts lately'}
        rows={recent.map((event) => ({
          key: `${event.at} ${event.event} ${event.rule}`,
          values: [
            <Flexbox gap={2} key={'what'}>
              {event.title}
              <Hint>{event.detail}</Hint>
            </Flexbox>,
            toldOf(event),
            <time
              dateTime={new Date(event.at * 1000).toISOString()}
              key={'when'}
              title={formatTime(event.at)}
            >
              {formatAgo(event.at)}
            </time>,
          ],
        }))}
      />
    )}
  </Flexbox>
);

const AlertsView = memo(() => {
  const { data, error, mutate } = useAlerts();
  const canChange = useCan('keys:manage');
  const onChanged = () => mutate();

  if (error && !data) return <LoadError error={error} onRetry={onChanged} />;
  if (!data) return <Loading debugId={'NorthCXAlerts'} />;
  if (!data.enabled)
    return (
      <WidePage>
        <Hint>
          Alerts are switched off in the server’s settings file. To use them, remove
          NORTHCX_ALERTS=off there and restart the server.
        </Hint>
      </WidePage>
    );
  return (
    <WidePage>
      <Now alerts={data} />
      <Lately recent={data.recent} />
      <Columns>
        <Rules alerts={data} canChange={canChange} onChanged={onChanged} />
        <Emails
          alerts={data}
          canChange={canChange}
          key={data.emails.join()}
          onChanged={onChanged}
        />
      </Columns>
    </WidePage>
  );
});

const Alerts = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Alerts</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <AlertsView />
    </ConnectGate>
  </Flexbox>
));

export default Alerts;
