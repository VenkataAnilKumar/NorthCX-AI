'use client';

import { Button, Empty, Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { HeadsetIcon } from 'lucide-react';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import { ActorTag, ActorTile } from '@/northcx/shared/actor';
import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan, useCustomerAgents, useQueue } from '@/northcx/shared/data';
import { Figure, Figures } from '@/northcx/shared/Figure';
import { agentName, formatRate } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';

import { AgentPage } from './AgentPage';
import { AgentSetup } from './AgentSetup';
import { useOverview, useReleaseRequests } from './data';

const styles = stylex.create({
  agent: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '16px',
    padding: '20px',
    backgroundColor: cssVar.colorBgContainer,
  },
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '28px',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1080px',
    marginInline: 'auto',
    paddingBlockStart: '24px',
    paddingBlockEnd: '48px',
    paddingInline: '24px',
  },
  scroll: { flex: '1', overflowY: 'auto', minHeight: 0 },
  text: {
    margin: 0,
    fontSize: '14px',
    lineHeight: 1.55,
    color: cssVar.colorTextSecondary,
    whiteSpace: 'pre-line',
  },
  title: { margin: 0, fontSize: '16px', fontWeight: 700 },
});

const Overview = memo(() => {
  const { data, error, mutate } = useOverview();
  const queue = useQueue();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXOverview'} />;
  const days = Math.round((data.period.to - data.period.from) / 86_400);
  const waiting = queue.items?.filter((item) => item.open).length;

  return (
    <section>
      <Figures>
        {waiting !== undefined && (
          <Figure
            link={waiting ? '/inbox' : undefined}
            name={'Waiting for you now'}
            value={waiting}
          />
        )}
        <Figure name={`Conversations in ${days} days`} value={data.conversations} />
        <Figure
          detail={`${data.containmentRate.numerator} of ${data.containmentRate.denominator} conversations`}
          name={'Not handed to a person'}
          value={formatRate(data.containmentRate)}
        />
        <Figure
          detail={`${data.approvalRate.numerator} of ${data.approvalRate.denominator} replies`}
          name={'Waited for approval'}
          value={formatRate(data.approvalRate)}
        />
      </Figures>
    </section>
  );
});

const AgentsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canChange = useCan('versions:create');
  const { data, error, mutate } = useCustomerAgents();
  const requests = useReleaseRequests();
  const go = (next: Record<string, string>) => setParams(next, { replace: true });
  const id = params.get('id');
  const version = Number(params.get('version'));

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXAgents'} />;

  if (id) {
    const open = (number?: number, show?: string) =>
      go({ id, ...(number && { version: String(number) }), ...(show && { show }) });
    return (
      <AgentPage
        editing={params.get('show') === 'edit'}
        id={id}
        version={Number.isInteger(version) && version > 0 ? version : undefined}
        onEdit={(number) => open(number, 'edit')}
        onLeave={() => go({})}
        onOpen={open}
        onReleased={() => mutate()}
      />
    );
  }

  return (
    <div {...stylex.props(styles.scroll)}>
      <div {...stylex.props(styles.page)}>
        <Overview />
        {data.length === 0 && (
          <Empty
            description={'Agents you publish in NorthCX appear here.'}
            icon={HeadsetIcon}
            title={'No customer agents yet'}
          />
        )}
        {requests.error && !requests.data && (
          <LoadError error={requests.error} onRetry={() => requests.mutate()} />
        )}
        {data.map((agent) => (
          <article key={agent.id} {...stylex.props(styles.agent)}>
            <Flexbox gap={20}>
              <Flexbox horizontal align={'center'} gap={12}>
                <ActorTile actor={'agent'} icon={HeadsetIcon} />
                <Flexbox flex={1}>
                  <h2 {...stylex.props(styles.title)}>{agentName(agent.id)}</h2>
                  <span {...stylex.props(styles.text)}>
                    {agent.version ? `Version ${agent.version}` : 'From the server’s own files'}
                  </span>
                </Flexbox>
                <ActorTag actor={'agent'}>AI agent</ActorTag>
              </Flexbox>
              {[
                ...new Set(
                  requests.data?.requests
                    .filter(
                      (request) => request.agent === agent.id && request.version !== agent.version,
                    )
                    .map((request) => request.version),
                ),
              ].map((number) => (
                <Flexbox horizontal align={'center'} gap={12} key={number} wrap={'wrap'}>
                  <ActorTag actor={'person'}>{`Version ${number} waits for approval`}</ActorTag>
                  <Button size={'small'} onClick={() => go({ id: agent.id, version: `${number}` })}>
                    Look at it
                  </Button>
                </Flexbox>
              ))}
              <AgentSetup
                instructions={agent.instructions}
                tools={agent.tools}
                topics={agent.forcedTopics}
              />
              <Flexbox horizontal gap={8}>
                {canChange && (
                  <Button
                    aria-label={`Change the ${agentName(agent.id)}`}
                    onClick={() => go({ id: agent.id, show: 'edit' })}
                  >
                    Change it
                  </Button>
                )}
                <Button
                  aria-label={`Versions of the ${agentName(agent.id)}`}
                  onClick={() => go({ id: agent.id })}
                >
                  Versions
                </Button>
              </Flexbox>
            </Flexbox>
          </article>
        ))}
      </div>
    </div>
  );
});

const CustomerAgents = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<h1 {...stylex.props(styles.title)}>Agents</h1>} right={<AccessButton />} />
    <ConnectGate>
      <AgentsView />
    </ConnectGate>
  </Flexbox>
));

export default CustomerAgents;
