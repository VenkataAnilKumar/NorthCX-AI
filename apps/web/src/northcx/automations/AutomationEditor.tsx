'use client';

import { Button, Flexbox, Input, Select, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type {
  NorthCXAutomationCatalog,
  NorthCXAutomationDefinition,
  NorthCXAutomationTrigger,
} from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import { Loading, nanoid } from '@/northcx/shared/app';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { agentName, humanize, idFrom } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';

import { api } from './api';
import { useAutomation, useAutomationCatalog } from './data';
import {
  describeStep,
  describeTrigger,
  inOurWords,
  intervalName,
  INTERVALS,
  kindsFor,
  MAX_SECONDS,
  REPORTS,
  STARTERS,
  STEP_KINDS,
  type StepDraft,
  stepDraft,
  type StepKind,
  stepProblem,
  stepsOf,
  withDefaults,
} from './utils';

const MAX_STEPS = 10;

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

const WIDE = { width: '100%' };

interface ChoiceProps {
  /** An option the server no longer has can still be shown and replaced. */
  label: string;
  names?: (id: string) => string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}

const Choice = ({ label, names = humanize, onChange, options, value }: ChoiceProps) => (
  <Field label={label}>
    <Select
      options={[...new Set([...options, value])].map((id) => ({ label: names(id), value: id }))}
      style={WIDE}
      value={value}
      onChange={(next) => onChange(String(next))}
    />
  </Field>
);

interface StepFormProps {
  catalog: NorthCXAutomationCatalog;
  first: boolean;
  kinds: Exclude<StepKind, 'other'>[];
  onChange: (change: Partial<StepDraft>) => void;
  problem?: string;
  step: StepDraft;
  trigger: NorthCXAutomationTrigger['type'];
}

const StepForm = memo<StepFormProps>(
  ({ catalog, first, kinds, onChange, problem, step, trigger }) => {
    const { kind } = step;
    if (kind === 'other')
      return (
        <Hint>
          {describeStep(step.original!).title}. This form keeps the step as it is; it can only be
          changed on the agent server.
        </Hint>
      );
    const agent = (
      <Choice
        label={'Agent'}
        names={agentName}
        options={catalog.agents}
        value={step.agent}
        onChange={(value) => onChange({ agent: value })}
      />
    );
    const days = (
      <Field label={'How many days to look back'}>
        <Input
          inputMode={'numeric'}
          value={step.days}
          onChange={(e) => onChange({ days: e.target.value.trim() })}
        />
      </Field>
    );
    return (
      <>
        <Choice
          label={'What happens'}
          names={(id) => STEP_KINDS[id as keyof typeof STEP_KINDS]}
          options={kinds}
          value={kind}
          onChange={(value) => onChange({ kind: value as StepKind })}
        />
        {kind === 'report' && (
          <>
            <Choice
              label={'Report'}
              names={(id) => REPORTS[id] ?? humanize(id)}
              options={catalog.reports}
              value={step.report}
              onChange={(report) => onChange({ report })}
            />
            {days}
          </>
        )}
        {kind === 'simulate' && (
          <>
            {agent}
            <Choice
              label={'Run with'}
              names={(id) => (id === 'live' ? 'Your AI model' : 'Recorded replies')}
              options={['scripted', 'live']}
              value={step.mode}
              onChange={(mode) => onChange({ mode })}
            />
          </>
        )}
        {kind === 'gate' && (
          <Hint>If every test passed, the automation ends here and does nothing more.</Hint>
        )}
        {kind === 'criteria' && (
          <>
            {agent}
            <Field
              label={'What should be so'}
              hint={
                'One sentence on each line, up to 5. An AI reads each conversation, with personal data hidden, and says whether each is so. It needs your AI model.'
              }
            >
              <TextArea
                autoSize={{ maxRows: 8, minRows: 2 }}
                placeholder={'The agent says when the order will arrive'}
                value={step.criteria}
                onChange={(e) => onChange({ criteria: e.target.value })}
              />
            </Field>
            <Field label={'Most conversations to judge, 1 to 20'}>
              <Input
                inputMode={'numeric'}
                value={step.sample}
                onChange={(e) => onChange({ sample: e.target.value.trim() })}
              />
            </Field>
            {days}
          </>
        )}
        {kind === 'assistant' && (
          <>
            <Choice
              label={'Assistant'}
              options={catalog.assistants}
              value={step.assistant}
              onChange={(assistant) => onChange({ assistant })}
            />
            <Field
              label={'What it should do'}
              hint={
                [
                  !first && 'Write {{previous}} where the result of the step before should go.',
                  (trigger === 'event' || trigger === 'webhook') &&
                    `Write {{input}} where what ${trigger === 'event' ? 'happened' : 'the other system sent'} should go. Email addresses, phone numbers and card numbers in it are hidden from the assistant.`,
                ]
                  .filter(Boolean)
                  .join(' ') || undefined
              }
            >
              <TextArea
                autoSize={{ maxRows: 12, minRows: 3 }}
                maxLength={2000}
                value={step.prompt}
                onChange={(e) => onChange({ prompt: e.target.value })}
              />
            </Field>
          </>
        )}
        {kind === 'alert' && (
          <>
            <Choice
              label={'How serious'}
              options={['warning', 'critical']}
              value={step.severity}
              onChange={(severity) => onChange({ severity })}
            />
            <Field
              label={'What it says'}
              hint={
                'NorthCX lists it with its alerts, and sends it on if your server is set up to do that. After tests, it also names those that failed.'
              }
            >
              <Input
                maxLength={200}
                value={step.text}
                onChange={(e) => onChange({ text: e.target.value })}
              />
            </Field>
          </>
        )}
        {kind === 'person' && (
          <>
            <Field
              label={'What to ask'}
              hint={
                'They see the result so far and answer yes or no. Whoever started the run cannot answer it.'
              }
            >
              <Input
                maxLength={300}
                placeholder={'Is this report fine to send?'}
                value={step.ask}
                onChange={(e) => onChange({ ask: e.target.value })}
              />
            </Field>
            <Field label={'Most hours to wait, 1 to 72'}>
              <Input
                inputMode={'numeric'}
                value={step.hours}
                onChange={(e) => onChange({ hours: e.target.value.trim() })}
              />
            </Field>
          </>
        )}
        {kind === 'notify' && (
          <Choice
            label={'Where to'}
            names={(id) => id}
            options={catalog.destinations}
            value={step.to}
            onChange={(to) => onChange({ to })}
          />
        )}
        {kind === 'tag' && (
          <Field
            hint={`It is saved with “auto-” in front.${trigger === 'webhook' ? ' The call has to name the conversation, as “sessionId”.' : ''}`}
            label={'Label'}
          >
            <Input
              maxLength={32}
              placeholder={'low-rating'}
              value={step.tag}
              onChange={(e) => onChange({ tag: e.target.value.trim() })}
            />
          </Field>
        )}
        <FormError>{problem}</FormError>
      </>
    );
  },
);

type Definition = Omit<NorthCXAutomationDefinition, 'id'> & { id?: string };

interface AutomationFormProps {
  catalog: NorthCXAutomationCatalog;
  initial: Definition;
  onCancel: () => void;
  onSaved: (id: string) => Promise<unknown>;
}

const AutomationForm = memo<AutomationFormProps>(({ catalog, initial, onCancel, onSaved }) => {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description ?? '');
  const [trigger, setTrigger] = useState(initial.trigger);
  const [steps, setSteps] = useState(() =>
    initial.steps.map((step) => withDefaults(stepDraft(nanoid(8), step), catalog)),
  );
  // An example nobody has saved is worth asking about, even untouched.
  const [touched, setTouched] = useState(!initial.id && !!initial.name);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const release = useLeaveGuard(touched);

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      setTouched(true);
      set(value);
    };
  const changeSteps = change(setSteps);
  const kinds = kindsFor(catalog, trigger.type);
  const problems = steps.map((_, i) => stepProblem(steps, i));
  const needsName = name.trim().length < 3;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      const { id } = await api.saveAutomation(
        {
          description: description.trim(),
          id: initial.id ?? idFrom(name, `automation-${nanoid(6)}`).slice(0, 40),
          limits: initial.limits ?? { maxSeconds: MAX_SECONDS },
          name: name.trim(),
          steps: stepsOf(steps),
          trigger: { ...trigger, when: trigger.when?.trim() || undefined },
        },
        !initial.id,
      );
      release();
      toast.success('Draft saved. It does nothing until it is approved.');
      await onSaved(id);
    } catch (e) {
      setFailure(inOurWords((e as Error).message));
      setSaving(false);
    }
  };

  return (
    <Pane>
      <Hint>
        An automation never writes to a customer. Saving makes a draft, which a second person has to
        approve before it runs.
      </Hint>
      <Flexbox as={'form'} gap={20} onSubmit={submit}>
        <Field label={'Name'}>
          <Input maxLength={80} value={name} onChange={(e) => change(setName)(e.target.value)} />
        </Field>
        <Field label={'What it is for, if you like'}>
          <Input
            maxLength={500}
            value={description}
            onChange={(e) => change(setDescription)(e.target.value)}
          />
        </Field>
        <Field label={'When it starts'}>
          <Select
            style={WIDE}
            value={trigger.type}
            options={[
              { label: 'On a schedule', value: 'schedule' },
              { label: 'When someone starts it', value: 'manual' },
              ...(catalog.events.length > 0
                ? [{ label: 'When something happens', value: 'event' }]
                : []),
              { label: 'When another system calls it', value: 'webhook' },
            ]}
            onChange={(value) =>
              change(setTrigger)(
                value === 'schedule'
                  ? { everyHours: 24, type: 'schedule' }
                  : value === 'event'
                    ? { event: catalog.events[0], type: 'event' }
                    : { type: value as 'manual' | 'webhook' },
              )
            }
          />
        </Field>
        {trigger.type === 'schedule' && (
          <Field hint={'The first run is one full wait after it is approved.'} label={'How often'}>
            <Select
              style={WIDE}
              value={String(trigger.everyHours)}
              options={[
                ...INTERVALS,
                ...(INTERVALS.some(({ value }) => value === String(trigger.everyHours))
                  ? []
                  : [
                      {
                        label: intervalName(trigger.everyHours),
                        value: String(trigger.everyHours),
                      },
                    ]),
              ]}
              onChange={(value) =>
                change(setTrigger)({ everyHours: Number(value), type: 'schedule' })
              }
            />
          </Field>
        )}
        {trigger.type === 'event' && (
          <Choice
            label={'What has to happen'}
            names={(id) => describeTrigger({ event: id, type: 'event' })}
            options={catalog.events}
            value={trigger.event ?? ''}
            onChange={(event) => change(setTrigger)({ event, type: 'event' })}
          />
        )}
        {trigger.type === 'webhook' ? (
          <>
            <Hint>
              Once the draft is saved, its page shows the address to call and what to send.
            </Hint>
            <Field
              label={'Start only if'}
              hint={
                'Leave it empty to start at every call. “input” is what the other system sends as JSON, so input.total > 100 looks at its “total”.'
              }
            >
              <Input
                maxLength={300}
                placeholder={'input.total > 100'}
                value={trigger.when ?? ''}
                onChange={(e) => change(setTrigger)({ type: 'webhook', when: e.target.value })}
              />
            </Field>
          </>
        ) : (
          trigger.when && <Hint>It starts only if {trigger.when}.</Hint>
        )}
        <Heading>Steps</Heading>
        <ol {...stylex.props(styles.list)}>
          {steps.map((step, i) => (
            <li key={step.key} {...stylex.props(styles.step)}>
              <Heading>Step {i + 1}</Heading>
              <StepForm
                catalog={catalog}
                first={i === 0}
                kinds={kinds}
                // What is still empty in a new form is not yet a mistake.
                problem={touched ? problems[i] : undefined}
                step={step}
                trigger={trigger.type}
                onChange={(part) =>
                  changeSteps(
                    steps.map((other) => (other.key === step.key ? { ...other, ...part } : other)),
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
                    onClick={() => changeSteps(steps.filter(({ key }) => key !== step.key))}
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
            <Button
              onClick={() =>
                changeSteps([
                  ...steps,
                  { ...withDefaults(stepDraft(nanoid(8)), catalog), kind: kinds[0] },
                ])
              }
            >
              Add a step
            </Button>
          </div>
        )}
        <FormError>
          {touched && needsName ? 'Give it a name of at least 3 letters.' : failure}
        </FormError>
        <Flexbox horizontal gap={8}>
          <Button
            disabled={!touched || needsName || problems.some(Boolean)}
            htmlType={'submit'}
            loading={saving}
            type={'primary'}
          >
            Save as a draft
          </Button>
          <Button disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        </Flexbox>
      </Flexbox>
    </Pane>
  );
});

type EditorProps = Pick<AutomationFormProps, 'onCancel' | 'onSaved'>;

const EMPTY: Definition = {
  name: '',
  steps: [{ id: 'step-1', kind: 'person' }],
  trigger: { type: 'manual' },
};

export const NewAutomation = memo<EditorProps>((props) => {
  const { data: catalog, error, mutate } = useAutomationCatalog();
  const [start, setStart] = useState<Definition>();
  if (error && !catalog) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!catalog) return <Loading debugId={'NorthCXAutomationCatalog'} />;
  if (start) return <AutomationForm catalog={catalog} initial={start} {...props} />;

  return (
    <Pane>
      <Hint>Start from an example and change what you like, or start with an empty one.</Hint>
      <ul {...stylex.props(styles.list)}>
        {STARTERS.filter(({ needs }) => catalog[needs].length > 0).map(
          ({ definition, description }) => (
            <li key={definition.name} {...stylex.props(styles.step)}>
              <Flexbox gap={4}>
                <Heading>{definition.name}</Heading>
                <Hint>{description}</Hint>
              </Flexbox>
              <div>
                <Button
                  aria-label={`Start from “${definition.name}”`}
                  onClick={() => setStart(definition)}
                >
                  Start from this
                </Button>
              </div>
            </li>
          ),
        )}
      </ul>
      <Flexbox horizontal gap={8}>
        <Button onClick={() => setStart(EMPTY)}>Start with an empty one</Button>
        <Button onClick={props.onCancel}>Cancel</Button>
      </Flexbox>
    </Pane>
  );
});

export const EditAutomation = memo<EditorProps & { id: string }>(({ id, ...props }) => {
  const catalog = useAutomationCatalog();
  const { data, error, mutate } = useAutomation(id);
  const failed = error ?? catalog.error;
  if (failed && !(data && catalog.data))
    return <LoadError error={failed} onRetry={() => Promise.all([mutate(), catalog.mutate()])} />;
  if (!data || !catalog.data) return <Loading debugId={'NorthCXAutomationEditor'} />;
  return (
    <AutomationForm
      catalog={catalog.data}
      initial={data.definition}
      {...props}
      onSaved={async (saved) => {
        await mutate();
        await props.onSaved(saved);
      }}
    />
  );
});
