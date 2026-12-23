'use client';

import type { NorthCXAgentVersion, NorthCXLiveAgent } from '@lobechat/types';
import { Button, confirmModal, Flexbox, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';
import { Link } from 'react-router';

import Loading from '@/components/Loading/BrandTextLoading';
import { northcxService } from '@/services/northcx';

import { useCan, useReleaseChecklist, useTests } from './data';
import { Fact, Facts } from './Facts';
import { Heading, Hint } from './Form';
import { releaseChecks } from './helpers/agents';
import { agentName, formatTime } from './helpers/format';
import LoadError from './LoadError';
import { RunTests, Verdict } from './SimulationRuns';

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

/** About the version customers get now. */
export const LivePanel = memo<LivePanelProps>(({ id, live, onReleased }) => {
  const canGoBack = useCanGoBack();
  const { release, version } = live;
  const previous = versionName(release?.previousVersion ?? null);

  const goBack = () =>
    confirmRelease(
      `Go back to ${previous.replace(/^T/, 't').replace(/^V/, 'v')}?`,
      `Customers of the ${agentName(id)} get it right away. ${versionName(version)} is kept, and you can make it live again.`,
      'Go back',
      async () => {
        const { version: now } = await northcxService.rollBackAgent(id);
        await onReleased();
        return `${versionName(now)} is live.`;
      },
    );

  return (
    <Flexbox gap={20}>
      <Flexbox gap={8}>
        <Verdict good>Live now</Verdict>
        <Hint>This is what customers get.</Hint>
      </Flexbox>
      {release ? (
        <Facts>
          <Fact name={'Made live by'} value={release.by} />
          <Fact name={'Since'} value={formatTime(release.createdAt)} />
          <Fact name={'Before that'} value={previous} />
        </Facts>
      ) : (
        <Hint>
          It comes from a file on the NorthCX server. Nobody has made another version live yet.
        </Hint>
      )}
      {release && canGoBack && (
        <div>
          <Button onClick={goBack}>Go back to what was live before</Button>
        </div>
      )}
    </Flexbox>
  );
});

interface ReleasePanelProps {
  id: string;
  onReleased: () => Promise<unknown>;
  version: NorthCXAgentVersion;
}

/** What is left to do before a version may go live. */
export const ReleasePanel = memo<ReleasePanelProps>(({ id, onReleased, version }) => {
  const canChange = useCan('versions:create');
  const canPublish = useCan('releases:publish');
  const canRelease = canChange && canPublish;
  const canGoBack = useCanGoBack();
  const [runId, setRunId] = useState<string>();
  const canTest = useCan('simulations:run');
  const { data, error, mutate } = useReleaseChecklist(id, version.number);
  const { data: tests, mutate: refreshTests } = useTests();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXReleaseChecklist'} />;

  const checks = releaseChecks(data);
  const failing = new Set(checks.filter(({ status }) => status === 'fail').map(({ key }) => key));
  const name = versionName(version.number);

  const release = (environment: 'production' | 'staging') =>
    confirmRelease(
      environment === 'staging'
        ? `Put ${name.toLowerCase()} in staging?`
        : `Make ${name.toLowerCase()} live?`,
      environment === 'staging'
        ? 'Staging is for your own team to try. Customers do not get it.'
        : `Customers of the ${agentName(id)} get it right away. You can go back to what is live now.`,
      environment === 'staging' ? 'Put it in staging' : 'Make it live',
      async () => {
        const { message } = await northcxService.releaseAgent(id, version.number, environment);
        await Promise.all([mutate(), onReleased()]);
        // A server can insist that a second person agrees; NorthCX then says who has to do what.
        return message ?? `${name} is ${environment === 'staging' ? 'in staging' : 'live'}.`;
      },
    );

  const goBack = () =>
    confirmRelease(
      `Go back to ${name.toLowerCase()}?`,
      `It was live before, so it needs no new tests. Customers of the ${agentName(id)} get it right away.`,
      'Go back to it',
      async () => {
        await northcxService.rollBackAgent(id, version.number);
        await onReleased();
        return `${name} is live.`;
      },
    );

  return (
    <Flexbox gap={20}>
      <Flexbox gap={8}>
        <Verdict good={data.ready || undefined}>
          {data.ready ? 'Ready to go live' : 'Not live yet'}
        </Verdict>
        <Hint>Customers do not get this version.</Hint>
      </Flexbox>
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
        {canRelease && (
          <Button disabled={!data.ready} type={'primary'} onClick={() => release('production')}>
            Make it live
          </Button>
        )}
        {canChange && failing.has('staged') && (
          <Button disabled={failing.has('scenarios')} onClick={() => release('staging')}>
            Put it in staging
          </Button>
        )}
        {canGoBack && version.everReleased && (
          <Button onClick={goBack}>Go back to this version</Button>
        )}
      </Flexbox>
    </Flexbox>
  );
});
