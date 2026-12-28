'use client';

import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXAgentSpec, NorthCXAgentVersion, NorthCXLiveAgent } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';
import { Link } from 'react-router';

import { Loading } from '@/northcx/shared/app';
import { useCan, useTests } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Heading, Hint } from '@/northcx/shared/Form';
import { agentName, formatTime, outOf } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { RunTests } from '@/northcx/shared/RunTests';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { useDraftSummary, useReleaseChecklist, useReleaseRequests } from './data';
import { ReleaseRequest } from './ReleaseRequest';
import { releaseChecks, requestsOn, usersOf } from './utils';

const styles = stylex.create({
  bad: { color: cssVar.colorErrorText },
  check: { display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '14px' },
  checks: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  detail: { overflowWrap: 'anywhere' },
  good: { color: cssVar.colorSuccessText },
  mark: { fontWeight: 600 },
  warn: { color: 'var(--ncx-person)' },
});

const MARKS = {
  fail: { style: styles.bad, word: 'No' },
  info: { style: null, word: 'Note' },
  pass: { style: styles.good, word: 'Yes' },
  warn: { style: styles.warn, word: 'Look at this' },
};

export const versionName = (version: number | null) =>
  version === null ? 'The server’s own file' : `Version ${version}`;

/** Asks first, then does it, and says what came of it. */
const confirmRelease = (
  title: string,
  content: string,
  okText: string,
  act: () => Promise<string>,
) =>
  confirmModal({
    cancelText: 'Cancel',
    content,
    okText,
    onOk: async () => {
      try {
        toast.success(await act());
      } catch (e) {
        toast.error((e as Error).message);
      }
    },
    title,
  });

interface LivePanelProps {
  id: string;
  live: NorthCXLiveAgent;
  onReleased: () => Promise<unknown>;
}

const useCanGoBack = () => {
  const canChange = useCan('versions:create');
  return useCan('releases:rollback') && canChange;
};

/** About the version that is live now. */
export const LivePanel = memo<LivePanelProps>(({ id, live, onReleased }) => {
  const canGoBack = useCanGoBack();
  const { release, version } = live;
  // Before its first version this agent did not exist, unless the server has a file for it.
  const isFirst = release?.previousVersion === null && !live.baseline;
  const previous = isFirst ? 'It was not live' : versionName(release?.previousVersion ?? null);
  const users = usersOf(live.spec);
  const canReview = useCan('shadow:review');
  const unchanged = useDraftSummary(live.spec.shadow && canReview ? id : undefined).data;

  const goBack = () =>
    confirmRelease(
      isFirst
        ? `Take the ${agentName(id)} offline?`
        : `Go back to ${previous.replace(/^T/, 't').replace(/^V/, 'v')}?`,
      `${
        isFirst
          ? users === 'Customers'
            ? 'Customers can no longer use it. A mailbox or number it answers gets no replies until you choose another agent under Connections.'
            : 'Your team and your automations can no longer use it.'
          : `${users} get what was live before right away.`
      } ${versionName(version)} is kept, and you can make it live again.`,
      isFirst ? 'Take it offline' : 'Go back',
      async () => {
        const { version: now } = await api.rollBackAgent(id);
        await onReleased();
        return isFirst ? `The ${agentName(id)} is offline.` : `${versionName(now)} is live.`;
      },
    );

  return (
    <Flexbox gap={20}>
      <Flexbox gap={8}>
        <Verdict good>Live now</Verdict>
        <Hint>
          {live.spec.shadow
            ? 'It writes replies, and customers get those a person sends.'
            : `This is what ${users === 'Customers' ? 'customers get' : 'your team gets'}.`}
        </Hint>
      </Flexbox>
      {release ? (
        <Facts>
          <Fact name={'Made live by'} value={release.by} />
          <Fact name={'Since'} value={formatTime(release.createdAt)} />
          <Fact name={'Before that'} value={previous} />
        </Facts>
      ) : (
        <Hint>
          It comes from a file on the agent server. Nobody has made another version live yet.
        </Hint>
      )}
      {unchanged && (
        <Flexbox gap={6}>
          <Facts>
            <Fact
              name={'Sent unchanged in 30 days'}
              value={
                unchanged.denominator ? `${outOf(unchanged)} replies` : 'No replies decided yet'
              }
            />
          </Facts>
          <Hint>
            This is how often people sent what it wrote as it was. Read some of the changed ones
            before you let it answer by itself.
          </Hint>
        </Flexbox>
      )}
      {release && canGoBack && (
        <div>
          <Button onClick={goBack}>
            {isFirst ? 'Take it offline' : 'Go back to what was live before'}
          </Button>
        </div>
      )}
    </Flexbox>
  );
});

interface ReleasePanelProps {
  id: string;
  /** Another version is live now. */
  isServed: boolean;
  onReleased: () => Promise<unknown>;
  spec: NorthCXAgentSpec;
  version: NorthCXAgentVersion;
}

/** What is left to do before a version may go live. */
export const ReleasePanel = memo<ReleasePanelProps>(
  ({ id, isServed, onReleased, spec, version }) => {
    const canChange = useCan('versions:create');
    const canPublish = useCan('releases:publish');
    const canRelease = canChange && canPublish;
    const canGoBack = useCanGoBack();
    const [runId, setRunId] = useState<string>();
    const canTest = useCan('simulations:run');
    const { data, error, mutate } = useReleaseChecklist(id, version.number);
    const { data: tests, mutate: refreshTests } = useTests();
    const requests = useReleaseRequests(id);
    if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
    if (requests.error && !requests.data)
      return <LoadError error={requests.error} onRetry={() => requests.mutate()} />;
    if (!data || !requests.data) return <Loading debugId={'NorthCXReleaseChecklist'} />;

    const checks = releaseChecks(data);
    const failing = new Set(checks.filter(({ status }) => status === 'fail').map(({ key }) => key));
    const name = versionName(version.number);
    const users = usersOf(spec);

    const { refused, waiting } = requestsOn(requests.data.requests, version.number);
    const waitsFor = (environment: string) =>
      waiting.some((request) => request.environment === environment);
    const needsSecond = (environment: string) =>
      !!requests.data?.secondPerson.includes(environment);
    const refresh = () => Promise.all([mutate(), requests.mutate(), onReleased()]);

    const release = async (environment: 'production' | 'staging') => {
      const { waiting: asked } = await api.releaseAgent(id, version.number, environment);
      await refresh();
      return asked
        ? 'Sent for approval.'
        : `${name} is ${environment === 'staging' ? 'in staging' : 'live'}.`;
    };

    const ask = (environment: 'production' | 'staging') =>
      confirmRelease(
        environment === 'staging'
          ? `Ask to put ${name.toLowerCase()} in staging?`
          : `Ask to make ${name.toLowerCase()} live?`,
        'Someone else who may make versions live has to approve it. Nothing changes before that.',
        'Ask for approval',
        () => release(environment),
      );

    const confirm = (environment: 'production' | 'staging') =>
      confirmRelease(
        environment === 'staging'
          ? `Put ${name.toLowerCase()} in staging?`
          : `Make ${name.toLowerCase()} live?`,
        environment === 'staging'
          ? 'Staging is only for trying it out. What is live does not change.'
          : `${users} can use it right away. You can ${isServed ? 'go back to what is live now' : 'take it offline again'}.`,
        environment === 'staging' ? 'Put it in staging' : 'Make it live',
        () => release(environment),
      );

    const start = (environment: 'production' | 'staging') =>
      (needsSecond(environment) ? ask : confirm)(environment);

    const goBack = () =>
      confirmRelease(
        isServed ? `Go back to ${name.toLowerCase()}?` : `Make ${name.toLowerCase()} live again?`,
        `It was live before, so it needs no new tests. ${users} can use it right away.`,
        isServed ? 'Go back to it' : 'Make it live again',
        async () => {
          await api.rollBackAgent(id, version.number);
          await onReleased();
          return `${name} is live.`;
        },
      );

    return (
      <Flexbox gap={20}>
        <Flexbox gap={8}>
          <Verdict good={(data.ready && !waitsFor('production')) || undefined}>
            {waitsFor('production')
              ? 'Waiting for approval'
              : data.ready
                ? 'Ready to go live'
                : 'Not live yet'}
          </Verdict>
          <Hint>{users} cannot use this version yet.</Hint>
          {refused && (
            <Hint>
              {refused.status === 'failed'
                ? 'It was approved, but could not be released'
                : 'It was not approved'}
              {refused.decisionNote ? `: ${refused.decisionNote}` : '.'}
            </Hint>
          )}
        </Flexbox>
        {waiting.map((request) => (
          <ReleaseRequest
            isServed={isServed}
            key={request.id}
            ready={request.environment === 'staging' ? !failing.has('scenarios') : data.ready}
            request={request}
            users={users}
            onDecided={refresh}
          />
        ))}
        <Flexbox gap={12}>
          <Heading>Before it can go live</Heading>
          <ul {...stylex.props(styles.checks)}>
            {checks.map(({ detail, key, status, title }) => (
              <li key={key} {...stylex.props(styles.check)}>
                <span>
                  {title}:{' '}
                  <b {...stylex.props(styles.mark, MARKS[status].style)}>{MARKS[status].word}</b>
                </span>
                {detail && (
                  <span {...stylex.props(styles.detail)}>
                    <Hint>{detail}</Hint>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Flexbox>
        {canTest && tests && failing.has('scenarios') && (
          <Flexbox gap={12}>
            <Heading>Test this version</Heading>
            <RunTests
              agent={id}
              initialMode={'scripted'}
              label={'Run its tests'}
              modes={tests.modes.filter((mode) => mode !== 'demo')}
              version={version.number}
              onDone={({ id: finished }) => {
                setRunId(finished);
                return Promise.all([mutate(), refreshTests()]);
              }}
            />
          </Flexbox>
        )}
        {runId && <Link to={`/simulations?show=runs&run=${runId}`}>See the test results</Link>}
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          {canRelease && !waitsFor('production') && (
            <Button disabled={!data.ready} type={'primary'} onClick={() => start('production')}>
              {needsSecond('production') ? 'Ask to make it live' : 'Make it live'}
            </Button>
          )}
          {canChange && failing.has('staged') && !waitsFor('staging') && (
            <Button disabled={failing.has('scenarios')} onClick={() => start('staging')}>
              {needsSecond('staging') ? 'Ask to put it in staging' : 'Put it in staging'}
            </Button>
          )}
          {canGoBack && version.everReleased && (
            <Button onClick={goBack}>
              {isServed ? 'Go back to this version' : 'Make it live again'}
            </Button>
          )}
        </Flexbox>
      </Flexbox>
    );
  },
);
