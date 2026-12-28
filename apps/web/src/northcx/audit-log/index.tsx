'use client';

import { Button, Center, Empty, Flexbox } from '@lobehub/ui';
import type { NorthCXAuditCheck, NorthCXAuditEntry } from '@northcx/types';
import { BanIcon, ScrollTextIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { FormError, Hint, Pane } from '@/northcx/shared/Form';
import { formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { roleName } from '@/northcx/shared/roles';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { api } from './api';
import { useAuditLog, useAuditNames } from './data';
import { actionName, describeEntry, detailName, detailText, outcomeName, whoDid } from './utils';

const ALL = 'all';

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);

const Entry = memo<{ entry: NorthCXAuditEntry }>(({ entry }) => (
  <Pane>
    <Facts>
      <Fact name={'Who'} value={whoDid(entry.actor)} />
      {/* `none`: there was no key, so there is no role. */}
      {entry.role !== 'none' && <Fact name={'Their role then'} value={roleName(entry.role)} />}
      <Fact name={'When'} value={formatTime(entry.at)} />
      <Fact name={'Outcome'} value={outcomeName(entry.outcome)} />
      {entry.target && <Fact name={'On'} value={entry.target} />}
      {Object.entries(entry.detail).map(([name, value]) => (
        <Fact
          key={name}
          name={detailName(name, value)}
          value={detailText(entry.action, name, value)}
        />
      ))}
      <Fact name={'Entry'} value={`${entry.id} (${entry.action})`} />
    </Facts>
    <Hint>
      Nobody can change or delete an entry here. So customers appear under a code, and the text of a
      note stays with what it is about, for example under Done in the Inbox.
    </Hint>
  </Pane>
));

/** Goes through the whole log and says whether anyone has touched it. */
const CheckPage = memo(() => {
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [result, setResult] = useState<NorthCXAuditCheck>();

  const check = async () => {
    setChecking(true);
    setFailure(undefined);
    setResult(undefined);
    try {
      setResult(await api.checkAuditLog());
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Pane>
      <Hint>
        Every entry carries a fingerprint of itself and of the entry before it. This goes through
        all of them and finds any entry that was changed or taken out in the database.
      </Hint>
      <div>
        <Button loading={checking} type={'primary'} onClick={check}>
          Check every entry
        </Button>
      </div>
      <div role={'status'}>
        {result?.ok && (
          <Facts>
            <Fact
              name={'Result'}
              value={`Nothing was changed or taken out${
                result.checked === undefined ? '' : `: ${result.checked} entries checked`
              }.`}
            />
          </Facts>
        )}
      </div>
      {result && !result.ok && (
        <FormError>
          {result.brokenAt
            ? `Entry ${result.brokenAt} was changed, or one before it was taken out. Find out who can reach the database.`
            : 'An entry was changed or taken out. Ask whoever runs this server.'}
        </FormError>
      )}
      <FormError>{failure}</FormError>
      <Hint>
        It cannot tell whether the newest entries were taken out. Compare with a database backup for
        that.
      </Hint>
    </Pane>
  );
});

const AuditView = memo(() => {
  const [params, setParams] = useSearchParams();
  const action = params.get('action') ?? undefined;
  const actor = params.get('who') ?? undefined;
  const checking = params.get('show') === 'check';
  const { data: names } = useAuditNames();
  const { data, error, isValidating, mutate, setSize, size } = useAuditLog({ action, actor });

  const go = (change: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const name of ['id', 'show']) next.delete(name);
        for (const [name, value] of Object.entries(change)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true },
    );

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXAuditLog'} />;

  const entries = data.flatMap((page) => page.entries);
  const chosen = checking ? undefined : (params.get('id') ?? undefined);
  const selected = entries.find(({ id }) => String(id) === chosen) ?? entries[0];
  const loadingMore = isValidating && data.length < size;

  return (
    <SplitView
      chosen={checking || !!chosen}
      itemKey={checking ? 'check' : selected && String(selected.id)}
      listLabel={'Audit log'}
      panelLabel={'About this entry'}
      title={checking ? 'Check the log' : selected ? describeEntry(selected) : ''}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          {entries.length === 0 ? (
            <Center flex={1} padding={24}>
              <Empty
                description={'What people do here is written down as it happens.'}
                icon={ScrollTextIcon}
                title={action || actor ? 'Nothing matches' : 'Nothing written down yet'}
              />
            </Center>
          ) : (
            <Rows>
              {entries.map((entry) => (
                <Row
                  actor={'neutral'}
                  at={entry.at}
                  icon={entry.outcome === 'success' ? ScrollTextIcon : BanIcon}
                  key={entry.id}
                  selected={!checking && entry.id === selected?.id}
                  title={describeEntry(entry)}
                  onSelect={() => go({ id: String(entry.id) })}
                >
                  <RowMeta>
                    {whoDid(entry.actor)}
                    {entry.outcome !== 'success' && ` · ${outcomeName(entry.outcome)}`}
                  </RowMeta>
                </Row>
              ))}
              {data.at(-1)?.more && (
                <li>
                  <Button block loading={loadingMore} onClick={() => setSize(size + 1)}>
                    Show older entries
                  </Button>
                </li>
              )}
            </Rows>
          )}
        </>
      }
      tools={
        <Flexbox gap={8}>
          <Flexbox horizontal gap={8}>
            <Button loading={isValidating} style={{ flex: 1 }} onClick={() => mutate()}>
              Refresh
            </Button>
            <Button style={{ flex: 1 }} onClick={() => go({ show: 'check' })}>
              Check the log
            </Button>
          </Flexbox>
          <FilterSelect
            name={'Who'}
            value={actor ?? ALL}
            options={[
              { label: 'Everyone', value: ALL },
              ...(names?.actors ?? [])
                .map((value) => ({ label: whoDid(value), value }))
                .sort(byLabel),
            ]}
            onChange={(value) => go({ who: value === ALL ? undefined : String(value) })}
          />
          <FilterSelect
            name={'What'}
            value={action ?? ALL}
            options={[
              { label: 'Everything', value: ALL },
              ...(names?.actions ?? [])
                .map((value) => ({ label: actionName(value), value }))
                .sort(byLabel),
            ]}
            onChange={(value) => go({ action: value === ALL ? undefined : String(value) })}
          />
        </Flexbox>
      }
      onBack={() => go({})}
    >
      {checking ? <CheckPage /> : selected && <Entry entry={selected} />}
    </SplitView>
  );
});

const Guarded = memo(() =>
  useCan('audit:read') ? (
    <AuditView />
  ) : (
    <Center flex={1} padding={24}>
      <Empty
        description={'Ask your NorthCX admin for a role that can.'}
        icon={ScrollTextIcon}
        title={'Only an admin or an auditor can read the audit log'}
      />
    </Center>
  ),
);

const AuditLog = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Audit log</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <Guarded />
    </ConnectGate>
  </Flexbox>
));

export default AuditLog;
