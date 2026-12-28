'use client';

import { Button, Center, Empty, Flexbox } from '@lobehub/ui';
import { ScaleIcon } from 'lucide-react';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan } from '@/northcx/shared/data';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { usePolicies } from './data';
import { PolicyEditor } from './PolicyEditor';
import { PolicyPage, PolicyPanel } from './PolicyPage';
import { isKind, KINDS, standingOf } from './utils';

const PoliciesView = memo(() => {
  const [params, setParams] = useSearchParams();
  const canWrite = useCan('versions:create');
  const { data: policies, error, mutate } = usePolicies();
  const go = (next: Record<string, string>) => setParams(next, { replace: true });

  if (error && !policies) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!policies) return <Loading debugId={'NorthCXPolicies'} />;

  const chosen = params.get('id') ?? undefined;
  const show = canWrite ? params.get('show') : null;
  const isNew = show === 'new';
  const policy = chosen ? policies.find(({ id }) => id === chosen) : policies[0];
  const editing = show === 'edit' && !!policy;
  const saved = async (id: string) => {
    await mutate();
    go({ id });
  };

  return (
    <SplitView
      chosen={!!chosen || isNew}
      itemKey={isNew ? 'new' : editing ? `edit ${policy.id}` : policy?.id}
      listLabel={'Policies'}
      panelLabel={'About this policy'}
      title={isNew ? 'New policy' : editing ? `Change “${policy.name}”` : (policy?.name ?? '')}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {policies.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                icon={ScaleIcon}
                title={'No policies yet'}
                description={
                  'A policy is a rule every customer agent has to follow, such as no refund above 500 or no promises about delivery.'
                }
              />
            </Center>
          ) : (
            <Rows>
              {policies.map((item) => {
                const { actor, label } = standingOf(item);
                return (
                  <Row
                    actor={actor}
                    icon={ScaleIcon}
                    key={item.id}
                    selected={!isNew && item.id === policy?.id}
                    title={item.name}
                    onSelect={() => go({ id: item.id })}
                  >
                    <RowMeta>
                      {label}
                      {isKind(item.policy) && ` · ${KINDS[item.policy].name}`}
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
        !editing &&
        policy && (
          <PolicyPanel
            policy={policy}
            onChanged={() => mutate()}
            onEdit={() => go({ id: policy.id, show: 'edit' })}
          />
        )
      }
      tools={
        canWrite && (
          <Button style={{ width: '100%' }} onClick={() => go({ show: 'new' })}>
            New policy
          </Button>
        )
      }
      onBack={() => go({})}
    >
      {isNew ? (
        <PolicyEditor onCancel={() => go({})} onSaved={saved} />
      ) : editing ? (
        <PolicyEditor policy={policy} onCancel={() => go({ id: policy.id })} onSaved={saved} />
      ) : (
        policy && <PolicyPage policy={policy} />
      )}
    </SplitView>
  );
});

const Policies = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Policies</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <PoliciesView />
    </ConnectGate>
  </Flexbox>
));

export default Policies;
