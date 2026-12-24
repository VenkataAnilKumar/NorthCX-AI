'use client';

import { Button, Center, Empty, Flexbox } from '@lobehub/ui';
import { FlaskConicalIcon } from 'lucide-react';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan, useTests } from '@/northcx/shared/data';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';
import { testTitle } from '@/northcx/shared/testing';

import { EditTest, NewTest } from './SimulationEditor';
import { ReleaseChecks, Run, Runs } from './SimulationRuns';
import { TestPanel, TestScript } from './SimulationTest';
import { standingOf } from './utils';

const ALL = 'all';

/** What can fill the space beside the list, other than a test. */
const PAGES = { edit: 'Change the test', new: 'New test', release: 'Release check', runs: 'Runs' };
type Page = keyof typeof PAGES;

const SimulationsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canWrite = useCan('scenarios:write');
  const { data, error, mutate } = useTests();

  /** Sets what is given, and closes whatever is open unless that is given too. */
  const go = (change: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const name of ['id', 'show', 'run', 'from']) next.delete(name);
        for (const [name, value] of Object.entries(change)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true },
    );

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXSimulations'} />;

  const canSave = canWrite && data.canSave;
  const agent = params.get('agent') ?? ALL;
  const items = data.tests.filter((test) => agent === ALL || test.agent === agent);
  const chosen = params.get('id') ?? undefined;
  const show = params.get('show') ?? '';
  const allowed = show === 'new' ? canSave : show === 'edit' ? canSave && !!chosen : true;
  const page = Object.hasOwn(PAGES, show) && allowed ? (show as Page) : undefined;
  const run = params.get('run') ?? undefined;
  const from = params.get('from') ?? undefined;
  const name = chosen ?? items[0]?.name;
  const saved = async (id: string) => {
    await mutate();
    go({ id });
  };

  return (
    <SplitView
      chosen={!!(page ?? chosen)}
      itemKey={page ? `${page} ${run ?? from ?? chosen ?? ''}` : name}
      listLabel={'Tests'}
      panelLabel={'About this test'}
      title={page ? PAGES[page] : testTitle({ name: name ?? '' })}
      list={
        items.length === 0 ? (
          <Center flex={1} padding={24}>
            <Empty
              description={'A test plays a customer conversation and checks what your agent does.'}
              icon={FlaskConicalIcon}
              title={'No tests yet'}
            />
          </Center>
        ) : (
          <>
            {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
            <Rows>
              {items.map((test) => (
                <Row
                  actor={'neutral'}
                  at={test.latest?.at}
                  icon={FlaskConicalIcon}
                  key={test.name}
                  selected={!page && test.name === name}
                  title={testTitle(test)}
                  onSelect={() => go({ id: test.name })}
                >
                  <RowMeta>
                    {standingOf(test).label}
                    {test.required && ' · Needed for a release'}
                  </RowMeta>
                </Row>
              ))}
            </Rows>
          </>
        )
      }
      panel={
        !page &&
        name && (
          <TestPanel
            all={data}
            name={name}
            summary={data.tests.find((test) => test.name === name)}
            onEdit={() => go({ id: name, show: 'edit' })}
            onRun={() => mutate()}
            onDeleted={() => {
              go({});
              void mutate();
            }}
          />
        )
      }
      tools={
        <Flexbox gap={8}>
          <Flexbox horizontal gap={8} wrap={'wrap'}>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'runs' })}>
              Runs
            </Button>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'release' })}>
              Release check
            </Button>
            {canSave && (
              <Button style={{ flex: 1 }} onClick={() => go({ show: 'new' })}>
                New test
              </Button>
            )}
          </Flexbox>
          <FilterSelect
            name={'Agent'}
            value={agent}
            options={[
              { label: 'Every agent', value: ALL },
              ...[...new Set(data.tests.map((test) => test.agent))].map((id) => ({
                label: humanize(id),
                value: id,
              })),
            ]}
            onChange={(value) => go({ agent: value === ALL ? undefined : String(value) })}
          />
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {page === 'new' && <NewTest from={from} onCancel={() => go({})} onSaved={saved} />}
      {page === 'edit' && chosen && (
        <EditTest name={chosen} onCancel={() => go({ id: chosen })} onSaved={saved} />
      )}
      {page === 'release' && <ReleaseChecks checks={data.checks} />}
      {page === 'runs' &&
        (run ? (
          <Run id={run} onBack={() => go({ show: 'runs' })} onOpenTest={(id) => go({ id })} />
        ) : (
          <Runs
            modes={data.modes}
            agents={data.checks
              .map((check) => check.agent)
              .sort((a, b) => Number(b === agent) - Number(a === agent))}
            onOpen={(id) => go({ run: id, show: 'runs' })}
            onRun={() => mutate()}
          />
        ))}
      {!page && name && <TestScript name={name} />}
    </SplitView>
  );
});

const Simulations = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Simulations</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <SimulationsView />
    </ConnectGate>
  </Flexbox>
));

export default Simulations;
