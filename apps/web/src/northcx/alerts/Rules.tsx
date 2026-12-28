'use client';

import { Button, Flexbox, Input } from '@lobehub/ui';
import type { NorthCXAlertRule, NorthCXAlerts } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { Field, FormError, Heading, Hint } from '@/northcx/shared/Form';
import { Table } from '@/northcx/shared/Table';
import { useAction } from '@/northcx/shared/useAction';

import { api } from './api';
import {
  countOfAnswers,
  inSeconds,
  isLimit,
  periodName,
  periodsFor,
  shownThreshold,
  thresholdOf,
  whenOf,
} from './utils';

interface RulesProps {
  alerts: NorthCXAlerts;
  canChange: boolean;
  onChanged: () => Promise<unknown>;
}

const RuleForm = memo<{ onChanged: () => Promise<unknown>; rule: NorthCXAlertRule }>(
  ({ onChanged, rule }) => {
    const { minSamples, name, on, threshold, windowMinutes } = rule;
    const [least, setLeast] = useState(String(minSamples));
    const [period, setPeriod] = useState(windowMinutes);
    const [than, setThan] = useState(shownThreshold(rule));
    const [failure, setFailure] = useState<string>();
    const { busy, run } = useAction(onChanged);
    const limit = isLimit(rule);
    const values = { minSamples, name, on, threshold, windowMinutes };

    const submit = (event: FormEvent) => {
      event.preventDefault();
      const newThreshold = thresholdOf(rule, than);
      const newLeast = countOfAnswers(least);
      if (typeof newThreshold === 'string') return setFailure(newThreshold);
      if (!newLeast) return setFailure('Write a whole number of answers, 1 or more.');
      setFailure(undefined);
      run(
        () =>
          api.saveRule({
            ...values,
            minSamples: newLeast,
            threshold: newThreshold,
            windowMinutes: period,
          }),
        'Saved.',
      );
    };

    return (
      <Flexbox as={'form'} gap={16} onSubmit={submit}>
        {!(limit && threshold === 1) && (
          <Field
            label={
              inSeconds(rule)
                ? 'Seconds an answer may take'
                : limit
                  ? 'Percentage of the limit that is used'
                  : 'Percentage of answers'
            }
          >
            <Input
              inputMode={'decimal'}
              maxLength={7}
              value={than}
              onChange={(e) => setThan(e.target.value)}
            />
          </Field>
        )}
        {!limit && (
          <>
            <Field label={'Look at'}>
              <FilterSelect
                name={'Look at'}
                value={String(period)}
                options={periodsFor(windowMinutes).map((minutes) => ({
                  label: periodName(minutes),
                  value: String(minutes),
                }))}
                onChange={(value) => setPeriod(Number(value))}
              />
            </Field>
            <Field
              label={'Answers needed before it counts'}
              hint={
                'With few conversations a day, choose the last 24 hours and a low number, or this alert may never be raised.'
              }
            >
              <Input
                inputMode={'numeric'}
                maxLength={6}
                value={least}
                onChange={(e) => setLeast(e.target.value)}
              />
            </Field>
          </>
        )}
        <FormError>{failure}</FormError>
        <Flexbox horizontal gap={8}>
          {!(limit && threshold === 1) && (
            <Button htmlType={'submit'} loading={busy}>
              Save alert
            </Button>
          )}
          <Button
            danger={on}
            disabled={busy}
            onClick={() =>
              run(
                () => api.saveRule({ ...values, on: !on }),
                on ? 'The alert is off.' : 'The alert is on.',
              )
            }
          >
            {on ? 'Switch off' : 'Switch on'}
          </Button>
        </Flexbox>
      </Flexbox>
    );
  },
);

export const Rules = memo<RulesProps>(
  ({ alerts: { rules, rulesFromFile }, canChange, onChanged }) => {
    const [chosen, setChosen] = useState<string>();
    const current = rules.find(({ name }) => name === chosen) ?? rules[0];

    return (
      <Flexbox gap={16}>
        <Heading>When an alert is raised</Heading>
        {rulesFromFile && (
          <Hint>
            These come from a file on the server, named in NORTHCX_ALERT_RULES. Change them there.
          </Hint>
        )}
        <Table
          columns={['Alert', 'State']}
          name={'When an alert is raised'}
          rows={rules.map((rule) => ({
            key: rule.name,
            values: [
              <Flexbox gap={2} key={'when'}>
                {rule.title}
                <Hint>{`When ${whenOf(rule)}.`}</Hint>
              </Flexbox>,
              rule.on ? 'On' : 'Off',
            ],
          }))}
        />
        {canChange && !rulesFromFile && (
          <>
            <FilterSelect
              name={'Alert to change'}
              options={rules.map(({ name, title }) => ({ label: title, value: name }))}
              value={current.name}
              onChange={(value) => setChosen(String(value))}
            />
            <RuleForm key={JSON.stringify(current)} rule={current} onChanged={onChanged} />
          </>
        )}
      </Flexbox>
    );
  },
);
