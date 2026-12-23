'use client';

import type { NorthCXAction, NorthCXAgentSpec } from '@lobechat/types';
import { Button, Checkbox, Flexbox, Input, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, type ReactNode, useState } from 'react';

import { northcxService } from '@/services/northcx';

import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from './Form';
import {
  actionsFor,
  type AgentDraft,
  agentDraft,
  isUnsupervised,
  specOf,
  toggleAction,
} from './helpers/agents';
import { humanize } from './helpers/format';

const styles = stylex.create({
  item: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    paddingBlock: '12px',
    borderBlockStartWidth: '1px',
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: cssVar.colorBorderSecondary,
  },
  list: { margin: 0, padding: 0, listStyle: 'none' },
  more: { display: 'flex', flexDirection: 'column', gap: '6px', paddingInlineStart: '26px' },
  warning: { margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--ncx-person)' },
});

interface ActionProps {
  action: NorthCXAction;
  draft: AgentDraft;
  onChange: (draft: AgentDraft) => void;
}

const Action = ({ action, draft, onChange }: ActionProps) => {
  const { approval, description, effect, name } = action;
  const on = draft.tools.includes(name);
  const always = draft.always.includes(name);
  return (
    <li {...stylex.props(styles.item)}>
      <Checkbox checked={on} onChange={(value) => onChange(toggleAction(draft, action, value))}>
        {humanize(name)}
      </Checkbox>
      <div {...stylex.props(styles.more)}>
        <Hint>{description}</Hint>
        {on && (effect === 'write' || always) && (
          <Checkbox
            checked={always}
            onChange={(value) =>
              onChange({
                ...draft,
                always: value
                  ? [...draft.always, name]
                  : draft.always.filter((other) => other !== name),
              })
            }
          >
            A person approves every use of “{humanize(name)}”
          </Checkbox>
        )}
        {on && approval && !always && (
          <Hint>It has its own rule for when a person has to approve it.</Hint>
        )}
        {on && isUnsupervised(action, draft.always) && (
          <p {...stylex.props(styles.warning)}>It changes things without anyone’s approval.</p>
        )}
      </div>
    </li>
  );
};

interface AgentEditorProps {
  actions: NorthCXAction[];
  draft: AgentDraft;
  initial: NorthCXAgentSpec;
  notice?: ReactNode;
  onCancel: () => void;
  onChange: (draft: AgentDraft) => void;
  onSaved: (version: number) => Promise<unknown>;
}

export const AgentEditor = memo<AgentEditorProps>(
  ({ actions, draft, initial, notice, onCancel, onChange, onSaved }) => {
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string>();
    const changed = JSON.stringify(agentDraft(initial)) !== JSON.stringify(draft);
    const release = useLeaveGuard(changed);
    const { missing, offered } = actionsFor(initial, actions);
    const topics = (initial.forced_handoff ?? []).map(({ name }) => humanize(name));

    const submit = async (event: FormEvent) => {
      event.preventDefault();
      setSaving(true);
      setFailure(undefined);
      try {
        const { number } = await northcxService.saveAgent(
          specOf(initial, draft),
          note.trim() || undefined,
        );
        release();
        toast.success(`Version ${number} saved. Customers do not get it yet.`);
        await onSaved(number);
      } catch (e) {
        setFailure((e as Error).message);
        setSaving(false);
      }
    };

    return (
      <Pane>
        {notice}
        <Hint>
          Saving makes a new version. Customers keep getting the live one until you make the new one
          live.
        </Hint>
        <Flexbox as={'form'} gap={20} onSubmit={submit}>
          <Field
            hint={'What the agent should do, how it should sound, and what it must not do.'}
            label={'Instructions'}
          >
            <TextArea
              autoSize={{ maxRows: 24, minRows: 8 }}
              maxLength={50_000}
              value={draft.instructions}
              onChange={(e) => onChange({ ...draft, instructions: e.target.value })}
            />
          </Field>
          <Flexbox gap={8}>
            <Heading>What it can do</Heading>
            <ul {...stylex.props(styles.list)}>
              {offered.map((action) => (
                <Action action={action} draft={draft} key={action.name} onChange={onChange} />
              ))}
              {missing.map((name) => (
                <li key={name} {...stylex.props(styles.item)}>
                  <Checkbox
                    checked={draft.tools.includes(name)}
                    onChange={(value) =>
                      onChange({
                        ...draft,
                        tools: value
                          ? [...draft.tools, name]
                          : draft.tools.filter((other) => other !== name),
                      })
                    }
                  >
                    {humanize(name)}
                  </Checkbox>
                  <div {...stylex.props(styles.more)}>
                    <Hint>
                      This NorthCX server does not have this action. Take it away to save the agent.
                    </Hint>
                  </div>
                </li>
              ))}
            </ul>
          </Flexbox>
          <Hint>
            {topics.length > 0 && `These subjects keep going to a person: ${topics.join(', ')}. `}
            Safety checks and other settings stay as they are.
          </Hint>
          <Field
            hint={'Your team sees this next to the version.'}
            label={'What you changed, if you like'}
          >
            <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <FormError>
            {draft.instructions.trim() ? failure : 'Write what the agent should do.'}
          </FormError>
          <Flexbox horizontal gap={8}>
            <Button
              disabled={!changed || !draft.instructions.trim()}
              htmlType={'submit'}
              loading={saving}
              type={'primary'}
            >
              Save as a new version
            </Button>
            <Button disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
          </Flexbox>
        </Flexbox>
      </Pane>
    );
  },
);
