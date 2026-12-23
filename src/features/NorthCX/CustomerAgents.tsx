'use client';

import { Empty, Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { HeadsetIcon } from 'lucide-react';
import { memo } from 'react';
import { Link } from 'react-router';

import Loading from '@/components/Loading/BrandTextLoading';
import NavHeader from '@/features/NavHeader';

import { ActorTag, ActorTile } from './actor';
import ConnectGate, { AccessButton } from './ConnectGate';
import { useCustomerAgents, useOverview, useQueue } from './data';
import { formatRate, humanize } from './format';
import LoadError from './LoadError';

const styles = stylex.create({
  agent: {
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '16px',
    padding: '20px',
    backgroundColor: cssVar.colorBgContainer,
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
    gap: '28px',
  },
  figure: { margin: 0, fontSize: '34px', fontWeight: 700, lineHeight: 1.1 },
  figureName: { margin: 0, fontSize: '14px', color: cssVar.colorTextSecondary },
  figures: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '24px',
    margin: 0,
  },
  heading: { margin: 0, fontSize: '15px', fontWeight: 600 },
  item: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBlock: '10px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: cssVar.colorBorderSecondary,
  },
  list: { margin: 0, padding: 0, listStyle: 'none' },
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
  waiting: { color: 'var(--ncx-person)' },
});

interface FigureProps {
  /** The counts behind a percentage. */
  detail?: string;
  link?: string;
  name: string;
  value: number | string;
}

const Figure = ({ detail, link, name, value }: FigureProps) => (
  <Flexbox gap={4}>
    <dt {...stylex.props(styles.figureName)}>{name}</dt>
    <dd {...stylex.props(styles.figure, !!link && styles.waiting)}>
      {link ? (
        <Link style={{ color: 'inherit' }} to={link}>
          {value}
        </Link>
      ) : (
        value
      )}
    </dd>
    {detail && <dd {...stylex.props(styles.figureName)}>{detail}</dd>}
  </Flexbox>
);

const Figures = memo(() => {
  const { data, error, mutate } = useOverview();
  const queue = useQueue();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXOverview'} />;
  const days = Math.round((data.period.to - data.period.from) / 86_400);
  const waiting = queue.items?.filter((item) => item.open).length;

  return (
    <section>
      <dl {...stylex.props(styles.figures)}>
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
      </dl>
    </section>
  );
});

const AgentsView = memo(() => {
  const { data, error, mutate } = useCustomerAgents();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXAgents'} />;

  return (
    <div {...stylex.props(styles.scroll)}>
      <div {...stylex.props(styles.page)}>
        <Figures />
        {data.length === 0 && (
          <Empty
            description={'Agents you publish in NorthCX appear here.'}
            icon={HeadsetIcon}
            title={'No customer agents yet'}
          />
        )}
        {data.map((agent) => (
          <article key={agent.id} {...stylex.props(styles.agent)}>
            <Flexbox gap={20}>
              <Flexbox horizontal align={'center'} gap={12}>
                <ActorTile actor={'agent'} icon={HeadsetIcon} />
                <Flexbox flex={1}>
                  <h2 {...stylex.props(styles.title)}>{humanize(agent.id)}</h2>
                  <span {...stylex.props(styles.text)}>
                    {agent.version ? `Version ${agent.version}` : 'From the server’s own files'}
                  </span>
                </Flexbox>
                <ActorTag actor={'agent'}>AI agent</ActorTag>
              </Flexbox>
              <div {...stylex.props(styles.columns)}>
                <Flexbox gap={10}>
                  <h3 {...stylex.props(styles.heading)}>Instructions</h3>
                  <p {...stylex.props(styles.text)}>{agent.instructions.trim()}</p>
                </Flexbox>
                <Flexbox gap={10}>
                  <h3 {...stylex.props(styles.heading)}>What it can do</h3>
                  <ul {...stylex.props(styles.list)}>
                    {agent.tools.map((tool) => (
                      <li key={tool.name} {...stylex.props(styles.item)}>
                        <span>
                          <strong>{humanize(tool.name)}</strong>
                          <p {...stylex.props(styles.text)}>{tool.description}</p>
                        </span>
                        {tool.approval ? (
                          <ActorTag actor={'person'}>Can need approval</ActorTag>
                        ) : (
                          <ActorTag actor={'agent'}>On its own</ActorTag>
                        )}
                      </li>
                    ))}
                  </ul>
                </Flexbox>
                {agent.forcedTopics.length > 0 && (
                  <Flexbox gap={10}>
                    <h3 {...stylex.props(styles.heading)}>Always goes to a person</h3>
                    <Flexbox horizontal gap={8} wrap={'wrap'}>
                      {agent.forcedTopics.map((topic) => (
                        <ActorTag actor={'person'} key={topic}>
                          {humanize(topic)}
                        </ActorTag>
                      ))}
                    </Flexbox>
                  </Flexbox>
                )}
              </div>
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
