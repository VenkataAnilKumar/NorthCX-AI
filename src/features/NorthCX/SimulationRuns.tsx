'use client';

import type {
  NorthCXTestMode,
  NorthCXTestResult,
  NorthCXTestRunSummary,
  NorthCXTests,
} from '@lobechat/types';
import { Button, Flexbox, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { CircleCheckIcon, CircleXIcon } from 'lucide-react';
import { memo, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';
import { northcxService } from '@/services/northcx';

import { useCan, useTestRun, useTestRuns } from './data';
import { FilterSelect } from './FilterSelect';
import { FormError, Heading, Hint, Pane } from './Form';
import { agentName, formatTime } from './helpers/format';
import { explainFailure, MODES, placeOf, testTitle } from './helpers/simulations';
import LoadError from './LoadError';
import { Row, RowMeta, Rows } from './SplitView';

const styles = stylex.create({
  bad: { color: cssVar.colorErrorText },
  failures: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    margin: 0,
    paddingInlineStart: '18px',
    fontSize: '14px',
    lineHeight: 1.5,
    overflowWrap: 'anywhere',
  },
  good: { color: cssVar.colorSuccessText },
  verdict: { margin: 0, fontSize: '15px', fontWeight: 600 },
});

export const Verdict = ({ children, good }: { children: string; good?: boolean }) => (
  <p {...stylex.props(styles.verdict, good === true && styles.good, good === false && styles.bad)}>
    {children}
  </p>
);

/** Why a test failed, and what was left out. A repeated test lists each reason once. */
export const ResultDetails = ({ result }: { result: NorthCXTestResult }) => {
  const reasons = new Set(
    result.trials.flatMap(({ failures }) =>
      failures.map((failure) => `${placeOf(failure.where)}. ${explainFailure(failure)}`),
    ),
  );
  return (
    <>
      {result.trials.length > 1 && (
        <Hint>
          Passed {result.trials.filter(({ passed }) => passed).length} of {result.trials.length}{' '}
          tries.
        </Hint>
      )}
      {reasons.size > 0 && (
        <ul {...stylex.props(styles.failures)}>
          {[...reasons].map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {result.notes.includes('judge check skipped') && (
        <Hint>
          Grading by an AI was left out, because it needs your AI model. The result does not count
          toward a release.
        </Hint>
      )}
    </>
  );
};

const countText = ({ counts }: NorthCXTestRunSummary) =>
  `${counts.passed} of ${counts.total} passed`;

interface RunTestsProps {
  agent: string;
  initialMode: NorthCXTestMode;
  label: string;
  modes: NorthCXTestMode[];
  onDone: (run: NorthCXTestRunSummary) => Promise<unknown> | void;
  /** Only tests whose name holds this. */
  only?: string;
  /** Without one, the version customers get now. */
  version?: number;
}

export const RunTests = memo<RunTestsProps>((props) => {
  const { agent, initialMode, label, modes, onDone, only, version } = props;
  const [mode, setMode] = useState(initialMode);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<string>();

  const run = async () => {
    setRunning(true);
    setFailure(undefined);
    try {
      const finished = await northcxService.runTests({ agent, mode, only, version });
      const allPassed = finished.counts.failed === 0;
      toast[allPassed ? 'success' : 'warning'](`Finished: ${countText(finished)}.`);
      await onDone(finished);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Flexbox gap={12}>
      <FilterSelect
        disabled={running}
        name={'Run with'}
        options={modes.map((value) => ({ label: MODES[value].label, value }))}
        value={mode}
        onChange={(value) => setMode(value as NorthCXTestMode)}
      />
      <Hint>{MODES[mode].hint}</Hint>
      <div>
        <Button loading={running} type={'primary'} onClick={run}>
          {label}
        </Button>
      </div>
      {running && <Hint>Running. With an AI model this can take a few minutes.</Hint>}
      <FormError>{failure}</FormError>
    </Flexbox>
  );
});

interface RunsProps {
  /** Every agent there is, the one to offer first in front. */
  agents: string[];
  modes: NorthCXTestMode[];
  onOpen: (runId: string) => void;
  onRun: () => Promise<unknown>;
}

export const Runs = memo<RunsProps>(({ agents, modes, onOpen, onRun }) => {
  const canRun = useCan('simulations:run');
  const [agent, setAgent] = useState(agents[0]);
  const { data, error, mutate } = useTestRuns();
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXTestRuns'} />;

  return (
    <Pane>
      <Flexbox gap={12}>
        <Heading>Run every test</Heading>
        {canRun && agents.length > 1 && (
          <FilterSelect
            name={'Agent to test'}
            options={agents.map((id) => ({ label: agentName(id), value: id }))}
            value={agent}
            onChange={(value) => setAgent(String(value))}
          />
        )}
        {canRun ? (
          <RunTests
            agent={agent}
            initialMode={'scripted'}
            label={'Run every test'}
            modes={modes}
            onDone={async ({ id }) => {
              await Promise.all([mutate(), onRun()]);
              onOpen(id);
            }}
          />
        ) : (
          <Hint>Your access key cannot run tests.</Hint>
        )}
      </Flexbox>
      <Flexbox gap={12}>
        <Heading>Past runs</Heading>
        {data.length === 0 ? (
          <Hint>No test has been run yet.</Hint>
        ) : (
          <Rows>
            {data.map((run) => (
              <Row
                actor={'neutral'}
                at={run.createdAt}
                icon={run.counts.failed === 0 ? CircleCheckIcon : CircleXIcon}
                key={run.id}
                selected={false}
                title={countText(run)}
                onSelect={() => onOpen(run.id)}
              >
                <RowMeta>{MODES[run.mode].label}</RowMeta>
              </Row>
            ))}
          </Rows>
        )}
      </Flexbox>
    </Pane>
  );
});

interface RunProps {
  id: string;
  onBack: () => void;
  onOpenTest: (name: string) => void;
}

export const Run = memo<RunProps>(({ id, onBack, onOpenTest }) => {
  const { data, error, mutate } = useTestRun(id);
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXTestRun'} />;
  // Failures are what someone opens a run for.
  const results = data.results.toSorted((a, b) => Number(a.passed) - Number(b.passed));

  return (
    <Pane>
      <Flexbox gap={6}>
        <Verdict good={data.counts.failed === 0}>{countText(data)}</Verdict>
        <Hint>
          {MODES[data.mode].label}, {formatTime(data.createdAt)}
        </Hint>
        <div>
          <Button size={'small'} onClick={onBack}>
            All runs
          </Button>
        </div>
      </Flexbox>
      {results.map((result) => (
        <Flexbox gap={8} key={result.name}>
          <Flexbox horizontal align={'center'} gap={12} justify={'space-between'}>
            <Heading>{testTitle(result)}</Heading>
            <Button
              aria-label={`Open the test “${testTitle(result)}”`}
              size={'small'}
              onClick={() => onOpenTest(result.name)}
            >
              Open
            </Button>
          </Flexbox>
          <Verdict good={result.passed}>{result.passed ? 'Passed' : 'Failed'}</Verdict>
          <ResultDetails result={result} />
        </Flexbox>
      ))}
    </Pane>
  );
});

export const ReleaseChecks = ({ checks }: Pick<NorthCXTests, 'checks'>) => (
  <Pane>
    <Hint>
      A new version of an agent can only go live once every required test has passed for exactly
      that version, with recorded replies or your AI model. This shows the versions that are live
      now. For another version, open the agent under Agents.
    </Hint>
    {checks.length === 0 && <Hint>There are no agents to check.</Hint>}
    {checks.map(({ agent, covered, reasons, required, satisfied }) => (
      <Flexbox gap={8} key={agent}>
        <Heading>{agentName(agent)}</Heading>
        <Verdict good={satisfied}>
          {satisfied ? 'Every needed test passed' : 'Some needed tests have not passed'}
        </Verdict>
        <Hint>
          {covered} of {required} required tests passed.
        </Hint>
        {reasons.length > 0 && (
          <ul {...stylex.props(styles.failures)}>
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
      </Flexbox>
    ))}
  </Pane>
);
