'use client';

import { Button, Center, confirmModal, Empty, Flexbox, toast } from '@lobehub/ui';
import { HandIcon, WorkflowIcon } from 'lucide-react';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import Loading from '@/components/Loading/BrandTextLoading';
import NavHeader from '@/features/NavHeader';
import { northcxService } from '@/services/northcx';

import { EditAutomation, NewAutomation } from './AutomationEditor';
import { AutomationPage, AutomationPanel } from './AutomationPage';
import { AutomationRun } from './AutomationRun';
import ConnectGate, { AccessButton } from './ConnectGate';
import { useAutomations, useCan } from './data';
import { describeTrigger, standingOf } from './helpers/automations';
import LoadError from './LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from './SplitView';

const AutomationsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canWrite = useCan('versions:create');
  const canSwitch = useCan('keys:manage');
  const { data, error, mutate } = useAutomations();
  const go = (next: Record<string, string>) => setParams(next, { replace: true });

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXAutomations'} />;

  const { automations, enabled, waiting } = data;
  const chosen = params.get('id') ?? undefined;
  const run = params.get('run') ?? undefined;
  const show = canWrite ? params.get('show') : null;
  const isNew = show === 'new';
  const editing = show === 'edit' && !!chosen;
  const id = chosen ?? automations[0]?.id;
  const nameOf = (one?: string) => automations.find((item) => item.id === one)?.name;
  const saved = async (one: string) => {
    await mutate();
    go({ id: one });
  };

  const switchAll = (on: boolean) =>
    confirmModal({
      cancelText: 'Cancel',
      content: on
        ? 'Automations that are on start again as they are set up.'
        : 'Nothing starts any more, for anyone. What is running stops at its next step.',
      okButtonProps: { danger: !on },
      okText: on ? 'Allow automations' : 'Stop them all',
      onOk: async () => {
        try {
          await northcxService.switchAutomations(on);
          await mutate();
        } catch (e) {
          toast.error((e as Error).message);
        }
      },
      title: on ? 'Allow automations again?' : 'Stop all automations?',
    });

  return (
    <SplitView
      chosen={!!(chosen ?? run) || isNew}
      itemKey={isNew ? 'new' : run ? `run ${run}` : editing ? `edit ${id}` : id}
      listLabel={'Automations'}
      panelLabel={'About this automation'}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {!enabled && (
            <ListNote alert>All automations are stopped. An administrator can allow them.</ListNote>
          )}
          {automations.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={WorkflowIcon}
                title={'No automations yet'}
                description={
                  'An automation does a job by itself, such as testing an agent every day and raising an alert if a test fails.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {waiting.map((item) => (
                <Row
                  actor={'person'}
                  at={item.startedAt}
                  icon={HandIcon}
                  key={item.id}
                  selected={item.id === run}
                  title={item.waiting?.ask ?? 'Waiting for an answer'}
                  onSelect={() => go({ id: item.automationId, run: item.id })}
                >
                  <RowMeta>{nameOf(item.automationId)} waits for an answer</RowMeta>
                </Row>
              ))}
              {automations.map((item) => {
                const { actor, label } = standingOf(item);
                return (
                  <Row
                    actor={actor}
                    icon={WorkflowIcon}
                    key={item.id}
                    selected={!run && !isNew && item.id === id}
                    title={item.name}
                    onSelect={() => go({ id: item.id })}
                  >
                    <RowMeta>
                      {label} · {describeTrigger(item.trigger)}
                    </RowMeta>
                  </Row>
                );
              })}
            </Rows>
          )}
        </>
      }
      panel={
        !isNew &&
        !run &&
        !editing &&
        id && (
          <AutomationPanel
            enabled={enabled}
            id={id}
            onChanged={() => mutate()}
            onEdit={() => go({ id, show: 'edit' })}
            onOpenRun={(runId) => go({ id, run: runId })}
          />
        )
      }
      title={
        isNew
          ? 'New automation'
          : run
            ? `Run of “${nameOf(chosen ?? waiting.find((item) => item.id === run)?.automationId) ?? 'an automation'}”`
            : editing
              ? `Change “${nameOf(id) ?? id}”`
              : (nameOf(id) ?? id ?? '')
      }
      tools={
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          {canWrite && (
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'new' })}>
              New automation
            </Button>
          )}
          {canSwitch && (
            <Button danger={enabled} style={{ flex: 1 }} onClick={() => switchAll(!enabled)}>
              {enabled ? 'Stop all' : 'Allow automations'}
            </Button>
          )}
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {isNew ? (
        <NewAutomation onCancel={() => go({})} onSaved={saved} />
      ) : run ? (
        <AutomationRun
          id={run}
          onAnswered={() => mutate()}
          onBack={() => go(chosen ? { id: chosen } : {})}
        />
      ) : editing ? (
        <EditAutomation id={id!} onCancel={() => go({ id: id! })} onSaved={saved} />
      ) : (
        id && <AutomationPage id={id} onOpenRun={(runId) => go({ id, run: runId })} />
      )}
    </SplitView>
  );
});

const Automations = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Automations</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <AutomationsView />
    </ConnectGate>
  </Flexbox>
));

export default Automations;
