'use client';

import type { NorthCXTestDefinition } from '@lobechat/types';
import { Button, Checkbox, Flexbox, Input, Select, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';
import { useClientDataSWR } from '@/libs/swr';
import { northcxService } from '@/services/northcx';
import { nanoid } from '@/utils/uuid';

import { useCan, useCustomerAgents, useTest } from './data';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from './Form';
import { agentName, humanize } from './helpers/format';
import { idFrom } from './helpers/knowledge';
import {
  CUSTOMERS,
  describeChecks,
  OUTCOME_LABELS,
  type StepDraft,
  stepDraft,
  type StepKind,
  stepProblem,
  testOf,
  testTitle,
  warningText,
} from './helpers/simulations';
import LoadError from './LoadError';
import { Checks } from './SimulationTest';

const MAX_STEPS = 50;

const STEP_KINDS: Record<Exclude<StepKind, 'other'>, string> = {
  say: 'The customer says something',
  converse: 'A simulated customer talks',
  decide: 'Your team decides on an approval',
};

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  step: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '12px',
    padding: '16px',
  },
});

interface StepFormProps {
  first: boolean;
  onChange: (change: Partial<StepDraft>) => void;
  step: StepDraft;
  tools: string[];
}

const StepForm = memo<StepFormProps>(({ first, onChange, step, tools }) => {
  if (step.kind === 'other')
    return (
      <>
        <Hint>Nobody decides, and the approval runs out of time. This form keeps it as it is.</Hint>
        <Checks expect={step.original.expect} />
      </>
    );
  // An action the agent no longer has can still be taken out of the test.
  const choices = [...new Set([...tools, ...step.used, ...step.avoided])].map((name) => ({
    label: humanize(name),
    value: name,
  }));
  return (
    <>
      <Field label={'What happens'}>
        <Select
          options={Object.entries(STEP_KINDS).map(([value, label]) => ({ label, value }))}
          style={{ width: '100%' }}
          value={step.kind}
          onChange={(value) => onChange({ kind: value as StepKind, original: {} })}
        />
      </Field>
      {step.kind === 'say' && (
        <Field label={'What the customer says'}>
          <TextArea
            autoSize={{ maxRows: 8, minRows: 2 }}
            maxLength={4000}
            value={step.say}
            onChange={(e) => onChange({ say: e.target.value })}
          />
        </Field>
      )}
      {step.kind === 'converse' && (
        <>
          <Field label={'What kind of customer'}>
            <Select
              options={Object.entries(CUSTOMERS).map(([value, label]) => ({ label, value }))}
              style={{ width: '100%' }}
              value={step.customer}
              onChange={(value) => onChange({ customer: String(value) })}
            />
          </Field>
          <Field
            label={'What the customer wants'}
            hint={
              'With your AI model, an AI plays this customer. Otherwise a few fixed messages are used, which may not match this goal.'
            }
          >
            <Input
              maxLength={300}
              placeholder={'A refund for order 1042'}
              value={step.goal}
              onChange={(e) => onChange({ goal: e.target.value })}
            />
          </Field>
          <Field label={'Most messages from the customer, 1 to 20'}>
            <Input
              inputMode={'numeric'}
              value={step.maxTurns}
              onChange={(e) => onChange({ maxTurns: e.target.value.trim() })}
            />
          </Field>
        </>
      )}
      {step.kind === 'decide' && (
        <Field label={'What your team decides'}>
          <Select
            style={{ width: '100%' }}
            value={step.decision}
            options={[
              { label: 'Approve the action', value: 'approve' },
              { label: 'Reject the action', value: 'reject' },
            ]}
            onChange={(value) => onChange({ decision: String(value) })}
          />
        </Field>
      )}
      <Field label={'How it should end'}>
        <Select
          style={{ width: '100%' }}
          value={step.outcome}
          options={[
            { label: 'Do not check', value: '' },
            ...Object.entries(OUTCOME_LABELS).map(([value, label]) => ({ label, value })),
          ]}
          onChange={(value) => onChange({ outcome: String(value) })}
        />
      </Field>
      <Field label={'Actions the agent should use'}>
        <Select
          mode={'multiple'}
          options={choices}
          placeholder={'Do not check'}
          style={{ width: '100%' }}
          value={step.used}
          onChange={(value) => onChange({ used: value as string[] })}
        />
      </Field>
      <Field label={'Actions the agent should not use'}>
        <Select
          mode={'multiple'}
          options={choices}
          placeholder={'Do not check'}
          style={{ width: '100%' }}
          value={step.avoided}
          onChange={(value) => onChange({ avoided: value as string[] })}
        />
      </Field>
      <Field
        hint={'One on each line; the reply needs all of them. Capitals make no difference.'}
        label={'Words the reply should say'}
      >
        <TextArea
          autoSize={{ maxRows: 6, minRows: 1 }}
          value={step.includes}
          onChange={(e) => onChange({ includes: e.target.value })}
        />
      </Field>
      <Field hint={'One on each line.'} label={'Words the reply should not say'}>
        <TextArea
          autoSize={{ maxRows: 6, minRows: 1 }}
          value={step.excludes}
          onChange={(e) => onChange({ excludes: e.target.value })}
        />
      </Field>
      <FormError>{stepProblem(step, first)}</FormError>
    </>
  );
});

interface TestFormProps {
  /** A saved test keeps its name and agent. */
  editing: boolean;
  initial: Partial<NorthCXTestDefinition>;
  onCancel: () => void;
  onSaved: (name: string) => Promise<unknown>;
  warnings?: string[];
}

const TestForm = memo<TestFormProps>(({ editing, initial, onCancel, onSaved, warnings }) => {
  const canRequire = useCan('scenarios:require');
  const { data: agents } = useCustomerAgents();
  const [title, setTitle] = useState(initial.name ? testTitle({ name: initial.name }) : '');
  const [chosenAgent, setAgent] = useState(initial.agent);
  const [description, setDescription] = useState(initial.description ?? '');
  const [required, setRequired] = useState(initial.required ?? false);
  const [steps, setSteps] = useState(() =>
    (initial.turns ?? [{ say: '' }]).map((step) => stepDraft(nanoid(8), step)),
  );
  // A draft that nobody has saved is worth asking about, even untouched.
  const [touched, setTouched] = useState(!editing && !!initial.turns);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const release = useLeaveGuard(touched);

  const agent = chosenAgent ?? agents?.[0]?.id;
  const tools = agents?.find(({ id }) => id === agent)?.tools.map(({ name }) => name) ?? [];
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setTouched(true);
      set(value);
    };
  const changeSteps = change(setSteps);
  const overall = describeChecks(initial.expect);
  const problem = title.trim().length < 3 ? 'Give the test a name of at least 3 characters.' : '';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!agent) return;
    setSaving(true);
    setFailure(undefined);
    const test = testOf(initial, {
      agent,
      description,
      name: editing ? initial.name! : idFrom(title, `test-${nanoid(6).toLowerCase()}`),
      required,
      steps,
    });
    try {
      await (editing ? northcxService.updateTest(test) : northcxService.createTest(test));
      release();
      toast.success('Test saved.');
      await onSaved(test.name);
    } catch (e) {
      setFailure((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Pane>
      {warnings?.map((warning) => (
        <Hint key={warning}>{warningText(warning)}</Hint>
      ))}
      <Hint>
        {initial.model
          ? 'This test has recorded replies from the AI. If you change the steps, the recording may no longer fit them, and the test then only works with your AI model.'
          : 'A test you write has no recorded replies, so it needs your AI model to run. To get a test with recorded replies, open a real conversation and choose “Make a test from this”.'}
      </Hint>
      <Flexbox as={'form'} gap={20} onSubmit={submit}>
        {!editing && (
          <>
            <Field label={'Name'}>
              <Input
                maxLength={60}
                placeholder={'Late order is explained'}
                value={title}
                onChange={(e) => change(setTitle)(e.target.value)}
              />
            </Field>
            <Field label={'Agent'}>
              <Select
                options={(agents ?? []).map(({ id }) => ({ label: agentName(id), value: id }))}
                style={{ width: '100%' }}
                value={agent}
                onChange={(value) => change(setAgent)(String(value))}
              />
            </Field>
          </>
        )}
        <Field label={'What it is for, if you like'}>
          <Input
            maxLength={300}
            value={description}
            onChange={(e) => change(setDescription)(e.target.value)}
          />
        </Field>
        <Heading>Steps</Heading>
        <ol {...stylex.props(styles.list)}>
          {steps.map((step, i) => (
            <li key={step.id} {...stylex.props(styles.step)}>
              <Heading>Step {i + 1}</Heading>
              <StepForm
                first={i === 0}
                step={step}
                tools={tools}
                onChange={(part) =>
                  changeSteps(
                    steps.map((other) => (other.id === step.id ? { ...other, ...part } : other)),
                  )
                }
              />
              {steps.length > 1 && (
                <div>
                  <Button
                    danger
                    aria-label={`Remove step ${i + 1}`}
                    size={'small'}
                    type={'text'}
                    onClick={() => changeSteps(steps.filter(({ id }) => id !== step.id))}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
        {steps.length < MAX_STEPS && (
          <div>
            <Button onClick={() => changeSteps([...steps, stepDraft(nanoid(8), { say: '' })])}>
              Add a step
            </Button>
          </div>
        )}
        {overall.length > 0 && (
          <Flexbox gap={6}>
            <Heading>Over the whole conversation</Heading>
            <Checks expect={initial.expect} />
            <Hint>This form keeps these as they are.</Hint>
          </Flexbox>
        )}
        {canRequire && (
          <Checkbox checked={required} onChange={change(setRequired)}>
            A new version of the agent can only go live if this test passes
          </Checkbox>
        )}
        <FormError>{problem || failure}</FormError>
        <Flexbox horizontal gap={8}>
          <Button
            htmlType={'submit'}
            loading={saving}
            type={'primary'}
            disabled={
              !touched || !agent || !!problem || steps.some((s, i) => stepProblem(s, i === 0))
            }
          >
            Save test
          </Button>
          <Button disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        </Flexbox>
      </Flexbox>
    </Pane>
  );
});

type EditorProps = Pick<TestFormProps, 'onCancel' | 'onSaved'>;

const FromConversation = memo<EditorProps & { sessionId: string }>(({ sessionId, ...rest }) => {
  // NorthCX records each draft in its audit log, so it is only asked for once.
  const { data, error, mutate } = useClientDataSWR(
    ['northcx', 'testDraft', sessionId],
    () => northcxService.draftTest(sessionId),
    { revalidateIfStale: false, revalidateOnFocus: false, revalidateOnReconnect: false },
  );
  if (error) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXTestDraft'} />;
  // The name and text NorthCX suggests are made from the conversation's id, which tells nobody anything.
  const initial = {
    ...data.scenario,
    description: 'Made from a real conversation.',
    name: undefined,
  };
  return <TestForm editing={false} initial={initial} warnings={data.warnings} {...rest} />;
});

export const NewTest = ({ from, ...rest }: EditorProps & { from?: string }) =>
  from ? (
    <FromConversation sessionId={from} {...rest} />
  ) : (
    <TestForm editing={false} initial={{}} {...rest} />
  );

export const EditTest = memo<EditorProps & { name: string }>(({ name, ...rest }) => {
  const { data, error, mutate } = useTest(name);
  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXTestEditor'} />;
  return (
    <TestForm
      editing
      initial={data.definition}
      {...rest}
      onSaved={async (saved) => {
        await mutate();
        await rest.onSaved(saved);
      }}
    />
  );
});
