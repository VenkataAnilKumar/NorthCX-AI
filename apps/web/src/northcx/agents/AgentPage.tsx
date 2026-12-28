'use client';

import { Button, Flexbox } from '@lobehub/ui';
import type { NorthCXAction, NorthCXAgentSpec, NorthCXLiveAgent } from '@northcx/types';
import { FileTextIcon, GitCommitVerticalIcon, HandIcon, HeadsetIcon } from 'lucide-react';
import { memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { useCan } from '@/northcx/shared/data';
import { Heading, Hint, Pane } from '@/northcx/shared/Form';
import { agentName, formatTime } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { AgentEditor } from './AgentEditor';
import { LivePanel, ReleasePanel, versionName } from './AgentRelease';
import { AgentChanges, AgentSetup, setupTools } from './AgentSetup';
import { AgentTry } from './AgentTry';
import {
  useActions,
  useAgentVersion,
  useAgentVersions,
  useLiveAgent,
  useReleaseRequests,
} from './data';
import { agentDraft, requestsOn, specOf } from './utils';

interface VersionProps {
  actions: NorthCXAction[];
  live: NorthCXLiveAgent | null;
  number: number | null;
  spec: NorthCXAgentSpec;
  written?: { author: string; createdAt: number; note: string | null };
}

const Version = ({ actions, live, number, spec, written }: VersionProps) => (
  <Pane>
    {written && (
      <Flexbox gap={4}>
        <Hint>
          Saved by {written.author}, {formatTime(written.createdAt)}
        </Hint>
        {written.note && <Hint>“{written.note}”</Hint>}
      </Flexbox>
    )}
    {live && number !== live.version && (
      <Flexbox gap={10}>
        <Heading>What changes when it goes live</Heading>
        <AgentChanges after={spec} before={live.spec} />
      </Flexbox>
    )}
    <AgentSetup
      instructions={spec.instructions}
      reviewed={spec.shadow}
      tools={setupTools(spec, actions)}
      topics={(spec.forced_handoff ?? []).map(({ name }) => name)}
    />
  </Pane>
);

interface AgentPageProps {
  /** Opens the form on the version shown. */
  editing: boolean;
  id: string;
  onEdit: (version?: number) => void;
  onLeave: () => void;
  onOpen: (version?: number) => void;
  /** What is live has changed. */
  onReleased: () => Promise<unknown>;
  /** The version to show; without one, what is live, or else the newest. */
  version?: number;
}

/** One agent: its versions, how it can be changed, and which version customers get. */
export const AgentPage = memo<AgentPageProps>((props) => {
  const { id, version } = props;
  const actions = useActions();
  const live = useLiveAgent(id);
  const versions = useAgentVersions(id);
  const number = version ?? (live.data === null ? versions.data?.[0]?.number : undefined);
  const shown = useAgentVersion(id, number);
  const all = [actions, live, versions, ...(number ? [shown] : [])];
  const failed = all.find(({ data, error }) => error && !data);

  if (failed)
    return <LoadError error={failed.error} onRetry={() => all.map(({ mutate }) => mutate())} />;
  if (!actions.data || live.data === undefined || !versions.data || (number && !shown.data))
    return <Loading debugId={'NorthCXAgent'} />;
  const spec = shown.data?.spec ?? live.data?.spec;
  if (!spec)
    return (
      <LoadError
        error={new Error('There is no agent with this name.')}
        onRetry={() => all.map(({ mutate }) => mutate())}
      />
    );

  return (
    <LoadedAgent
      {...props}
      actions={actions.data}
      key={`${id} ${version} ${props.editing}`}
      live={live.data}
      spec={spec}
      versions={versions.data}
      onReleased={() => Promise.all([live.mutate(), versions.mutate(), props.onReleased()])}
      onSaved={() => versions.mutate()}
    />
  );
});

interface LoadedAgentProps extends AgentPageProps {
  actions: NorthCXAction[];
  live: NorthCXLiveAgent | null;
  onSaved: () => Promise<unknown>;
  spec: NorthCXAgentSpec;
  versions: NonNullable<ReturnType<typeof useAgentVersions>['data']>;
}

const LoadedAgent = memo<LoadedAgentProps>(
  ({
    actions,
    editing,
    id,
    live,
    onEdit,
    onLeave,
    onOpen,
    onReleased,
    onSaved,
    spec,
    version,
    versions,
  }) => {
    const canChange = useCan('versions:create');
    const canTry = useCan('simulations:run') && spec.audience !== 'staff';
    const requests = useReleaseRequests(id).data?.requests ?? [];
    const [draft, setDraft] = useState(() => agentDraft(spec));
    const number = version ?? (live ? live.version : versions[0].number);
    const summary = versions.find((item) => item.number === number);
    const isLive = !!live && number === live.version;
    const form = editing && canChange;
    // Someone may have saved a version after the one being changed, and never made it live.
    const newer = versions[0]?.number > (number ?? 0) && !versions[0].everReleased && versions[0];

    return (
      <SplitView
        chosen={form || version !== undefined}
        itemKey={`${number} ${form}`}
        listLabel={'Versions'}
        panelLabel={form ? 'Try it' : 'About this version'}
        panelLast={form}
        title={form ? `Change the ${agentName(id)}` : versionName(number)}
        list={
          <Rows>
            {versions.map((item) => {
              const current = item.number === live?.version;
              const waits = !current && requestsOn(requests, item.number).waiting.length > 0;
              return (
                <Row
                  actor={current ? 'agent' : waits ? 'person' : 'neutral'}
                  at={item.createdAt}
                  icon={current ? HeadsetIcon : waits ? HandIcon : GitCommitVerticalIcon}
                  key={item.number}
                  selected={item.number === number}
                  title={versionName(item.number)}
                  onSelect={() => onOpen(item.number)}
                >
                  <RowMeta>
                    {current
                      ? 'Live now'
                      : waits
                        ? 'Waiting for approval'
                        : item.everReleased
                          ? 'Was live before'
                          : 'Never live'}
                    {item.note && ` · ${item.note}`}
                  </RowMeta>
                </Row>
              );
            })}
            {live?.version === null && (
              <Row
                actor={'agent'}
                icon={FileTextIcon}
                selected={number === null}
                title={versionName(null)}
                onSelect={() => onOpen()}
              >
                <RowMeta>Live now</RowMeta>
              </Row>
            )}
          </Rows>
        }
        panel={
          form ? (
            canTry && (
              <AgentTry spec={draft.instructions.trim() ? specOf(spec, draft) : undefined} />
            )
          ) : live && isLive ? (
            <LivePanel id={id} live={live} onReleased={onReleased} />
          ) : (
            summary && (
              <ReleasePanel
                id={id}
                isServed={!!live}
                spec={spec}
                version={summary}
                onReleased={onReleased}
              />
            )
          )
        }
        tools={
          <Flexbox gap={10}>
            <Heading>{agentName(id)}</Heading>
            <Flexbox horizontal gap={8} wrap={'wrap'}>
              <Button style={{ flex: 1 }} onClick={onLeave}>
                All agents
              </Button>
              {canChange && !form && (
                <Button style={{ flex: 1 }} type={'primary'} onClick={() => onEdit(version)}>
                  Change it
                </Button>
              )}
            </Flexbox>
          </Flexbox>
        }
        onBack={() => onOpen()}
      >
        {form ? (
          <AgentEditor
            actions={actions}
            draft={draft}
            initial={spec}
            notice={
              newer && (
                <Flexbox gap={8}>
                  <Hint>
                    This starts from {versionName(number).toLowerCase()}.{' '}
                    {versionName(newer.number)} was saved later by {newer.author} and never went
                    live.
                  </Hint>
                  <div>
                    <Button size={'small'} onClick={() => onEdit(newer.number)}>
                      Start from version {newer.number} instead
                    </Button>
                  </div>
                </Flexbox>
              )
            }
            onCancel={() => onOpen(version)}
            onChange={setDraft}
            onSaved={async (saved) => {
              await onSaved();
              onOpen(saved);
            }}
          />
        ) : (
          <Version actions={actions} live={live} number={number} spec={spec} written={summary} />
        )}
      </SplitView>
    );
  },
);
