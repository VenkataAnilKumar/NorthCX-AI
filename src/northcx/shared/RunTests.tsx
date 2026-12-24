'use client';

import { Button, Flexbox, toast } from '@lobehub/ui';
import type { NorthCXTestMode, NorthCXTestRunSummary } from '@northcx/types';
import { memo, useState } from 'react';

import { sharedApi } from './api';
import { FilterSelect } from './FilterSelect';
import { FormError, Hint } from './Form';
import { countText, MODES } from './testing';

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
      const finished = await sharedApi.runTests({ agent, mode, only, version });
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
