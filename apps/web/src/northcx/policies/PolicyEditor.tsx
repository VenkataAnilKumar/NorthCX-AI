'use client';

import { Button, Flexbox, Input, Select, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type {
  NorthCXPolicy,
  NorthCXPolicyAction,
  NorthCXPolicyDraft,
  NorthCXPolicyProof,
} from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { Loading, nanoid } from '@/northcx/shared/app';
import { useCustomerAgents } from '@/northcx/shared/data';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { agentName, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { Verdict } from '@/northcx/shared/Verdict';

import { api } from './api';
import { usePolicyActions } from './data';
import {
  casesOf,
  configOf,
  describeCase,
  type Example,
  examplesProblem,
  formOf,
  isKind,
  KINDS,
  OUTCOME,
  type PolicyForm,
  type PolicyKind,
  ruleProblem,
} from './utils';

const MAX_EXAMPLES = 50;

/** What the agent server accepts as a name. */
const NAME = /^[\w .,'-]{3,80}$/;

const styles = stylex.create({
  example: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '12px',
    padding: '16px',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
});

const WIDE = { width: '100%' };

const EXPECTED = [
  { label: 'It is allowed', value: 'allowed' },
  { label: 'It is stopped', value: 'blocked' },
];

interface RuleProps {
  actions: NorthCXPolicyAction[];
  form: PolicyForm;
  onChange: (part: Partial<PolicyForm>) => void;
}

/** The settings of the chosen kind of rule. */
const Rule = ({ actions, form, onChange }: RuleProps) => {
  switch (form.kind) {
    case 'forbidden_phrases': {
      return (
        <Field
          hint={'One on each line. Capital letters make no difference, and only whole words count.'}
          label={'Words or phrases'}
        >
          <TextArea
            autoSize={{ maxRows: 12, minRows: 3 }}
            maxLength={4000}
            placeholder={'guarantee\nlegal advice'}
            value={form.phrases}
            onChange={(e) => onChange({ phrases: e.target.value })}
          />
        </Field>
      );
    }
    case 'max_reply_length': {
      return (
        <Field label={'Most characters in a reply'}>
          <Input
            inputMode={'numeric'}
            maxLength={6}
            placeholder={'600'}
            value={form.maxChars}
            onChange={(e) => onChange({ maxChars: e.target.value })}
          />
        </Field>
      );
    }
    case 'no_personal_data_in_reply': {
      return (
        <Field
          label={'What an agent may still write'}
          hint={
            'One on each line, such as your own support address or phone number. Leave it empty for none.'
          }
        >
          <TextArea
            autoSize={{ maxRows: 8, minRows: 2 }}
            maxLength={2000}
            placeholder={'help@example.com'}
            value={form.phrases}
            onChange={(e) => onChange({ phrases: e.target.value })}
          />
        </Field>
      );
    }
    case 'required_phrase': {
      return (
        <>
          <Field hint={'One word or phrase on each line.'} label={'When a reply mentions'}>
            <TextArea
              autoSize={{ maxRows: 8, minRows: 2 }}
              maxLength={2000}
              placeholder={'refund'}
              value={form.phrases}
              onChange={(e) => onChange({ phrases: e.target.value })}
            />
          </Field>
          <Field label={'It must also say'}>
            <Input
              maxLength={300}
              placeholder={'subject to approval'}
              value={form.mustInclude}
              onChange={(e) => onChange({ mustInclude: e.target.value })}
            />
          </Field>
        </>
      );
    }
    case 'tool_limit': {
      const inputs = actions.find(({ name }) => name === form.action)?.inputs ?? [];
      const choices = (offered: string[], chosen: string) =>
        [...new Set([...offered, chosen])]
          .filter(Boolean)
          .map((value) => ({ label: humanize(value), value }));
      return (
        <>
          <Field label={'Action'}>
            <Select
              style={WIDE}
              value={form.action || undefined}
              options={choices(
                actions.map(({ name }) => name),
                form.action,
              )}
              onChange={(value) => {
                const action = actions.find(({ name }) => name === value);
                onChange({ action: String(value), field: action?.inputs[0] ?? '' });
              }}
            />
          </Field>
          <Field label={'Number to limit'}>
            <Select
              options={choices(inputs, form.field)}
              style={WIDE}
              value={form.field || undefined}
              onChange={(value) => onChange({ field: String(value) })}
            />
          </Field>
          <Field hint={'Leave it empty for no highest number.'} label={'Highest number allowed'}>
            <Input
              inputMode={'decimal'}
              maxLength={16}
              placeholder={'50'}
              value={form.max}
              onChange={(e) => onChange({ max: e.target.value })}
            />
          </Field>
          <Field hint={'Leave it empty for no lowest number.'} label={'Lowest number allowed'}>
            <Input
              inputMode={'decimal'}
              maxLength={16}
              value={form.min}
              onChange={(e) => onChange({ min: e.target.value })}
            />
          </Field>
        </>
      );
    }
  }
};

interface ExampleFieldsProps {
  example: Example;
  form: PolicyForm;
  number: number;
  onChange: (part: Partial<Example>) => void;
  onRemove?: () => void;
  /** What came out when the examples were tried. */
  result?: NorthCXPolicyProof['results'][number];
}

const ExampleFields = ({
  example,
  form,
  number,
  onChange,
  onRemove,
  result,
}: ExampleFieldsProps) => (
  <li {...stylex.props(styles.example)}>
    <Heading>Example {number}</Heading>
    {example.fixed ? (
      <Hint>
        {describeCase(example.fixed)}. {OUTCOME[example.expected]}. This one was made outside the
        app and cannot be changed here.
      </Hint>
    ) : (
      <>
        <Field
          label={
            form.kind === 'tool_limit' ? humanize(form.field) || 'Number' : 'What the agent says'
          }
        >
          {form.kind === 'tool_limit' ? (
            <Input
              inputMode={'decimal'}
              maxLength={16}
              value={example.text}
              onChange={(e) => onChange({ text: e.target.value })}
            />
          ) : (
            <TextArea
              autoSize={{ maxRows: 8, minRows: 2 }}
              maxLength={4000}
              value={example.text}
              onChange={(e) => onChange({ text: e.target.value })}
            />
          )}
        </Field>
        <Field label={'What must happen'}>
          <Select
            options={EXPECTED}
            style={WIDE}
            value={example.expected}
            onChange={(value) => onChange({ expected: value as Example['expected'] })}
          />
        </Field>
      </>
    )}
    {result && (
      <Verdict good={result.ok}>
        {result.got
          ? `${result.ok ? 'As expected' : 'Not as expected'}: it is ${OUTCOME[result.got].toLowerCase()}`
          : 'This example could not be tried'}
      </Verdict>
    )}
    {onRemove && (
      <div>
        <Button
          danger
          aria-label={`Remove example ${number}`}
          size={'small'}
          type={'text'}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
    )}
  </li>
);

interface EditorProps {
  onCancel: () => void;
  onSaved: (id: string) => Promise<unknown>;
}

interface PolicyFormProps extends EditorProps {
  actions: NorthCXPolicyAction[];
  agents: string[];
  initial: { appliesTo: string[]; form: PolicyForm; id?: string; name: string };
}

const EditForm = memo<PolicyFormProps>(({ actions, agents, initial, onCancel, onSaved }) => {
  const [name, setName] = useState(initial.name);
  const [form, setForm] = useState(initial.form);
  const [some, setSome] = useState(initial.appliesTo.length > 0);
  const [appliesTo, setAppliesTo] = useState(initial.appliesTo);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState<'save' | 'try'>();
  const [failure, setFailure] = useState<string>();
  const [proof, setProof] = useState<NorthCXPolicyProof>();
  const release = useLeaveGuard(touched);

  const change = (part: Partial<PolicyForm>) => {
    setTouched(true);
    setProof(undefined);
    setFailure(undefined);
    setForm((before) => ({ ...before, ...part }));
  };
  const changeExample = (key: string, part: Partial<Example>) =>
    change({
      examples: form.examples.map((one) => (one.key === key ? { ...one, ...part } : one)),
    });

  const problem = ruleProblem(form) ?? examplesProblem(form);
  const nameProblem = NAME.test(name.trim())
    ? undefined
    : "Give it a name of 3 to 80 letters (a to z), digits, spaces and . , ' _ -";
  const agentsProblem = some && appliesTo.length === 0 ? 'Choose the agents it is for.' : undefined;

  const draft = (): NorthCXPolicyDraft => ({
    appliesTo: some ? appliesTo : [],
    cases: casesOf(form),
    config: configOf(form),
    id: initial.id,
    name: name.trim(),
    policy: form.kind,
  });

  const run = async (what: 'save' | 'try', action: () => Promise<unknown>) => {
    setBusy(what);
    setFailure(undefined);
    try {
      await action();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    return run('save', async () => {
      const { id } = await api.savePolicy(draft());
      release();
      toast.success('Saved as a draft.');
      await onSaved(id);
    });
  };

  return (
    <Pane>
      <Flexbox as={'form'} gap={20} onSubmit={submit}>
        {initial.id ? (
          <Hint>{KINDS[form.kind].hint}</Hint>
        ) : (
          <>
            <Field label={'Name'}>
              <Input
                maxLength={80}
                placeholder={'Refund limit'}
                value={name}
                onChange={(e) => {
                  setTouched(true);
                  setName(e.target.value);
                }}
              />
            </Field>
            <Field hint={KINDS[form.kind].hint} label={'Kind of rule'}>
              <Select
                style={WIDE}
                value={form.kind}
                options={Object.entries(KINDS)
                  .filter(([kind]) => kind !== 'tool_limit' || actions.length > 0)
                  .map(([value, kind]) => ({ label: kind.name, value }))}
                onChange={(kind) =>
                  change({
                    examples: form.examples.map((one) => ({ ...one, text: '' })),
                    kind: kind as PolicyKind,
                    phrases: '',
                  })
                }
              />
            </Field>
          </>
        )}
        <Rule actions={actions} form={form} onChange={change} />
        <Field label={'Which agents it is for'}>
          <Select
            style={WIDE}
            value={some ? 'some' : 'every'}
            options={[
              { label: 'Every customer agent, also new ones', value: 'every' },
              { label: 'Only some agents', value: 'some' },
            ]}
            onChange={(value) => {
              setTouched(true);
              setSome(value === 'some');
            }}
          />
        </Field>
        {some && (
          <Field label={'Agents'}>
            <Select
              mode={'multiple'}
              style={WIDE}
              value={appliesTo}
              options={[...new Set([...agents, ...initial.appliesTo])].map((id) => ({
                label: agentName(id),
                value: id,
              }))}
              onChange={(value) => {
                setTouched(true);
                setAppliesTo(value as unknown as string[]);
              }}
            />
          </Field>
        )}

        <Flexbox gap={6}>
          <Heading>Examples</Heading>
          <Hint>
            They show that the rule does what you mean. All of them have to come out right before
            the policy can be sent for approval.
          </Hint>
        </Flexbox>
        <ol {...stylex.props(styles.list)}>
          {form.examples.map((example, i) => (
            <ExampleFields
              example={example}
              form={form}
              key={example.key}
              number={i + 1}
              result={proof?.results[i]}
              onChange={(part) => changeExample(example.key, part)}
              onRemove={
                form.examples.length > 2 || example.fixed
                  ? () =>
                      change({ examples: form.examples.filter(({ key }) => key !== example.key) })
                  : undefined
              }
            />
          ))}
        </ol>
        <Flexbox horizontal gap={8} wrap={'wrap'}>
          {form.examples.length < MAX_EXAMPLES && (
            <Button
              onClick={() =>
                change({
                  examples: [...form.examples, { expected: 'blocked', key: nanoid(8), text: '' }],
                })
              }
            >
              Add an example
            </Button>
          )}
          <Button
            disabled={!!problem || !!busy}
            loading={busy === 'try'}
            onClick={() => run('try', async () => setProof(await api.tryPolicy(draft())))}
          >
            Try the examples
          </Button>
        </Flexbox>
        <FormError>
          {failure ?? (touched ? (nameProblem ?? agentsProblem ?? problem) : undefined)}
        </FormError>
        <Flexbox horizontal gap={8}>
          <Button
            disabled={!touched || !!(nameProblem ?? agentsProblem ?? problem) || busy === 'try'}
            htmlType={'submit'}
            loading={busy === 'save'}
            type={'primary'}
          >
            Save as a draft
          </Button>
          <Button disabled={!!busy} onClick={onCancel}>
            Cancel
          </Button>
        </Flexbox>
      </Flexbox>
    </Pane>
  );
});

/** A new policy, or a change to one. */
export const PolicyEditor = memo<EditorProps & { policy?: NorthCXPolicy }>(
  ({ policy, ...props }) => {
    const { data: actions, error, mutate } = usePolicyActions();
    const { data: agents, error: agentsError } = useCustomerAgents();
    const failed = error ?? agentsError;
    if (failed && !(actions && agents))
      return <LoadError error={failed} onRetry={() => mutate()} />;
    if (!actions || !agents) return <Loading debugId={'NorthCXPolicyEditor'} />;
    if (policy && !isKind(policy.policy))
      return (
        <Pane>
          <Hint>This kind of policy cannot be changed in the app. Use the API for it.</Hint>
        </Pane>
      );

    const newKey = () => nanoid(8);
    return (
      <EditForm
        {...props}
        actions={actions}
        agents={agents.map(({ id }) => id)}
        initial={
          policy
            ? {
                appliesTo: policy.appliesTo ?? [],
                form: formOf(policy.policy as PolicyKind, policy.config, policy.cases, newKey),
                id: policy.id,
                name: policy.name,
              }
            : {
                appliesTo: [],
                form: {
                  ...formOf('forbidden_phrases', {}, [], newKey),
                  examples: [
                    { expected: 'allowed', key: newKey(), text: '' },
                    { expected: 'blocked', key: newKey(), text: '' },
                  ],
                },
                name: '',
              }
        }
      />
    );
  },
);
