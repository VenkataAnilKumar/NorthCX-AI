'use client';

import type { NorthCXScorecard } from '@lobechat/types';
import { Button, confirmModal, Flexbox, Input, Select, TextArea, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type FormEvent, memo, useState } from 'react';

import Loading from '@/components/Loading/BrandTextLoading';
import { northcxService } from '@/services/northcx';
import { nanoid } from '@/utils/uuid';

import { useCan, useScorecard } from './data';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from './Form';
import {
  CHECKS,
  draftOf,
  isWholeNumber,
  type RuleDraft,
  ruleOf,
  ruleProblem,
} from './helpers/quality';
import LoadError from './LoadError';

const MAX_RULES = 20;

const styles = stylex.create({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  rule: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorderSecondary,
    borderRadius: '12px',
    padding: '16px',
  },
});

interface RuleFormProps {
  onChange: (change: Partial<RuleDraft>) => void;
  onRemove?: () => void;
  rule: RuleDraft;
}

const RuleForm = memo<RuleFormProps>(({ onChange, onRemove, rule }) => {
  const { number, phrases } = CHECKS[rule.check] ?? {};
  return (
    <>
      <Field label={'Name'}>
        <Input
          maxLength={120}
          value={rule.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </Field>
      <Field label={'What it checks'}>
        <Select
          options={Object.entries(CHECKS).map(([value, { label }]) => ({ label, value }))}
          style={{ width: '100%' }}
          value={rule.check}
          onChange={(value) => onChange({ check: String(value) })}
        />
      </Field>
      {number && (
        <Field label={number.label}>
          <Input
            inputMode={'numeric'}
            value={rule.n}
            onChange={(e) => onChange({ n: e.target.value.trim() })}
          />
        </Field>
      )}
      {phrases && (
        <Field hint={'One on each line. Capitals make no difference.'} label={'Words or phrases'}>
          <TextArea
            autoSize={{ maxRows: 8, minRows: 2 }}
            value={rule.phrases}
            onChange={(e) => onChange({ phrases: e.target.value })}
          />
        </Field>
      )}
      <Field label={'Importance, 1 to 10'}>
        <Input
          inputMode={'numeric'}
          value={rule.weight}
          onChange={(e) => onChange({ weight: e.target.value.trim() })}
        />
      </Field>
      <FormError>{ruleProblem(rule)}</FormError>
      {onRemove && (
        <div>
          <Button
            danger
            aria-label={`Remove the rule “${rule.label}”`}
            size={'small'}
            type={'text'}
            onClick={onRemove}
          >
            Remove
          </Button>
        </div>
      )}
    </>
  );
});

interface EditorProps {
  onDone: () => void;
  onSaved: () => Promise<unknown>;
  scorecard: NorthCXScorecard;
}

const Editor = memo<EditorProps>(({ onDone, onSaved, scorecard }) => {
  const [rules, setRules] = useState(() => scorecard.criteria.map(draftOf));
  const [passMark, setPassMark] = useState(String(scorecard.passMark));
  const [sample, setSample] = useState(String(Math.round(scorecard.sample * 100)));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const release = useLeaveGuard(touched);

  const change = (next: RuleDraft[]) => {
    setTouched(true);
    setRules(next);
  };
  const problem =
    (!isWholeNumber(passMark, 1, 100) && 'The pass mark is a whole number from 1 to 100.') ||
    (!isWholeNumber(sample, 0, 100) && 'The share is a whole number from 0 to 100.') ||
    undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      await northcxService.saveScorecard({
        criteria: rules.map(ruleOf),
        passMark: Number(passMark),
        sample: Number(sample) / 100,
      });
      release();
      await onSaved();
      toast.success('Scorecard saved.');
      onDone();
    } catch (e) {
      setFailure((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Flexbox as={'form'} gap={20} onSubmit={submit}>
      <Field
        hint={'A conversation with this score or more passes. Scores go from 0 to 100.'}
        label={'Pass mark'}
      >
        <Input
          inputMode={'numeric'}
          value={passMark}
          onChange={(e) => {
            setTouched(true);
            setPassMark(e.target.value.trim());
          }}
        />
      </Field>
      <Field
        label={'Share of ordinary conversations to review, in percent'}
        hint={
          'Conversations that went wrong are always in the review queue. This adds some of the others, so your team also sees normal work.'
        }
      >
        <Input
          inputMode={'numeric'}
          value={sample}
          onChange={(e) => {
            setTouched(true);
            setSample(e.target.value.trim());
          }}
        />
      </Field>
      <Heading>Rules</Heading>
      <ul {...stylex.props(styles.list)}>
        {rules.map((rule) => (
          <li key={rule.id} {...stylex.props(styles.rule)}>
            <RuleForm
              rule={rule}
              onChange={(part) =>
                change(rules.map((other) => (other.id === rule.id ? { ...other, ...part } : other)))
              }
              onRemove={
                rules.length > 1
                  ? () => change(rules.filter(({ id }) => id !== rule.id))
                  : undefined
              }
            />
          </li>
        ))}
      </ul>
      {rules.length < MAX_RULES && (
        <div>
          <Button
            onClick={() =>
              change([
                ...rules,
                {
                  check: 'no_errors',
                  id: `rule-${nanoid(8)}`,
                  label: '',
                  n: '',
                  phrases: '',
                  weight: '1',
                },
              ])
            }
          >
            Add a rule
          </Button>
        </div>
      )}
      <FormError>{problem ?? failure}</FormError>
      <Flexbox horizontal gap={8}>
        <Button
          disabled={!touched || !!problem || rules.some((rule) => ruleProblem(rule))}
          htmlType={'submit'}
          loading={saving}
          type={'primary'}
        >
          Save scorecard
        </Button>
        <Button disabled={saving} onClick={onDone}>
          Cancel
        </Button>
      </Flexbox>
    </Flexbox>
  );
});

const Scorecard = memo<{ onChanged: () => Promise<unknown> }>(({ onChanged }) => {
  const canEdit = useCan('releases:publish');
  const { data, error, mutate } = useScorecard();
  const [editing, setEditing] = useState(false);

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXScorecard'} />;
  const refresh = () => Promise.all([mutate(), onChanged()]);

  const reset = () =>
    confirmModal({
      cancelText: 'Keep ours',
      content: 'Your own rules, pass mark and share to review are deleted. This cannot be undone.',
      okButtonProps: { danger: true },
      okText: 'Use the standard scorecard',
      onOk: async () => {
        try {
          await northcxService.resetScorecard();
          await refresh();
        } catch (e) {
          toast.error((e as Error).message);
        }
      },
      title: 'Go back to the standard scorecard?',
    });

  return (
    <Pane>
      <Hint>
        NorthCX scores every conversation with these rules, from what it recorded. A change applies
        to all scores you look at from then on, older conversations included.
      </Hint>
      {editing ? (
        <Editor scorecard={data} onDone={() => setEditing(false)} onSaved={refresh} />
      ) : (
        <>
          <ul {...stylex.props(styles.list)}>
            {data.criteria.map(({ check, id, label, n, phrases, weight }) => (
              <li key={id} {...stylex.props(styles.rule)}>
                <Heading>{label}</Heading>
                <Hint>
                  {CHECKS[check]?.label ?? check}
                  {n !== undefined && `: ${n}`}
                  {phrases && `: ${phrases.join(', ')}`}
                  {` · Importance ${weight} of 10`}
                </Hint>
              </li>
            ))}
          </ul>
          <Hint>
            Pass mark: {data.passMark}. Ordinary conversations also sent for review:{' '}
            {Math.round(data.sample * 100)}%.
          </Hint>
          {canEdit ? (
            <Flexbox horizontal gap={8}>
              <Button type={'primary'} onClick={() => setEditing(true)}>
                Change the scorecard
              </Button>
              {!data.isDefault && <Button onClick={reset}>Use the standard scorecard</Button>}
            </Flexbox>
          ) : (
            <Hint>Your access key cannot change it. A NorthCX admin or release manager can.</Hint>
          )}
        </>
      )}
    </Pane>
  );
});

export default Scorecard;
