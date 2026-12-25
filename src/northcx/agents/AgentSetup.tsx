'use client';

import { Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { NorthCXAction, NorthCXAgentSpec } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';

import { ActorTag } from '@/northcx/shared/actor';
import { Heading, Hint } from '@/northcx/shared/Form';
import { humanize } from '@/northcx/shared/format';

import { changesBetween, isUnchanged } from './utils';

const styles = stylex.create({
  added: { marginInline: '2px', color: cssVar.colorSuccessText, fontWeight: 600 },
  changes: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    margin: 0,
    paddingInlineStart: '18px',
    listStyleType: 'disc',
    fontSize: '14px',
    lineHeight: 1.5,
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
    gap: '28px',
  },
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
  removed: { marginInline: '2px', color: cssVar.colorErrorText },
  text: {
    margin: 0,
    fontSize: '14px',
    lineHeight: 1.55,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-line',
  },
});

export interface SetupTool {
  /** Every use waits for a person. */
  always?: boolean;
  /** The action has its own rule that can hold a use of it. */
  approval: boolean;
  description: string;
  name: string;
}

export const setupTools = (spec: NorthCXAgentSpec, catalog: NorthCXAction[]): SetupTool[] =>
  spec.tools.map((name) => {
    const action = catalog.find((item) => item.name === name);
    return {
      always:
        spec.approvals?.always?.includes(name) ||
        (spec.shadow && action && action.effect !== 'read'),
      approval: action?.approval ?? false,
      description: action?.description ?? 'This agent server does not have this action.',
      name,
    };
  });

const Supervision = ({ always, approval }: SetupTool) => {
  if (always) return <ActorTag actor={'person'}>Always needs approval</ActorTag>;
  if (approval) return <ActorTag actor={'person'}>Can need approval</ActorTag>;
  return <ActorTag actor={'agent'}>On its own</ActorTag>;
};

interface AgentSetupProps {
  instructions: string;
  /** The agent writes drafts, and a person sends every reply. */
  reviewed?: boolean;
  tools: SetupTool[];
  /** Subjects that go to a person before the agent can answer. */
  topics: string[];
}

/** What an agent is told, may do, and must leave to people. */
export const AgentSetup = ({ instructions, reviewed, tools, topics }: AgentSetupProps) => (
  <div {...stylex.props(styles.columns)}>
    <Flexbox gap={10}>
      <Heading>Instructions</Heading>
      <p {...stylex.props(styles.text)}>{instructions.trim()}</p>
    </Flexbox>
    <Flexbox gap={10}>
      <Heading>What it can do</Heading>
      {tools.length === 0 && <Hint>It can only talk. It cannot look anything up.</Hint>}
      <ul {...stylex.props(styles.list)}>
        {tools.map((tool) => (
          <li key={tool.name} {...stylex.props(styles.item)}>
            <span>
              <strong>{humanize(tool.name)}</strong>
              <Hint>{tool.description}</Hint>
            </span>
            <Supervision {...tool} />
          </li>
        ))}
      </ul>
    </Flexbox>
    {reviewed && (
      <Flexbox align={'flex-start'} gap={10}>
        <Heading>Who sends its replies</Heading>
        <ActorTag actor={'person'}>A person sends every reply</ActorTag>
      </Flexbox>
    )}
    {topics.length > 0 && (
      <Flexbox gap={10}>
        <Heading>Always goes to a person</Heading>
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          {topics.map((topic) => (
            <ActorTag actor={'person'} key={topic}>
              {humanize(topic)}
            </ActorTag>
          ))}
        </Flexbox>
      </Flexbox>
    )}
  </div>
);

const quoted = (names: string[]) => names.map((name) => `“${humanize(name)}”`).join(', ');

/** What customers would notice if `after` took the place of `before`. */
export const AgentChanges = ({ after, before }: Record<'after' | 'before', NorthCXAgentSpec>) => {
  const changes = changesBetween(before, after);
  const { added, held, instructions, loosened, other, removed, reviewed } = changes;
  if (isUnchanged(changes)) return <Hint>It is the same as what is live.</Hint>;

  return (
    <Flexbox gap={14}>
      {(reviewed !== undefined ||
        added.length + removed.length + held.length + loosened.length + other.length > 0) && (
        <ul {...stylex.props(styles.changes)}>
          {reviewed === true && <li>A person sends every reply</li>}
          {reviewed === false && (
            <li>It answers customers by itself, without a person sending it</li>
          )}
          {added.length > 0 && <li>It can now use {quoted(added)}</li>}
          {removed.length > 0 && <li>It can no longer use {quoted(removed)}</li>}
          {held.length > 0 && <li>A person approves every use of {quoted(held)}</li>}
          {loosened.length > 0 && <li>Not every use of {quoted(loosened)} needs approval now</li>}
          {other.length > 0 && <li>Other settings changed: {quoted(other)}</li>}
        </ul>
      )}
      {instructions && (
        <Flexbox gap={6}>
          <Hint>Instructions, with new words underlined and old ones crossed out:</Hint>
          <p {...stylex.props(styles.text)}>
            {instructions.map(({ added: isNew, removed: isOld, value }, i) => {
              if (isNew)
                return (
                  <ins key={i} {...stylex.props(styles.added)}>
                    {value}
                  </ins>
                );
              if (isOld)
                return (
                  <del key={i} {...stylex.props(styles.removed)}>
                    {value}
                  </del>
                );
              return value;
            })}
          </p>
        </Flexbox>
      )}
    </Flexbox>
  );
};
