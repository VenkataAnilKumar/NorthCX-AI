'use client';

import { Button, Flexbox, Input, Select, toast } from '@lobehub/ui';
import type { NorthCXAction, NorthCXAgentTemplate } from '@northcx/types';
import { HeadsetIcon, UsersIcon } from 'lucide-react';
import { type FormEvent, memo, useState } from 'react';

import { Loading } from '@/northcx/shared/app';
import { Field, FormError, Heading, Hint, Pane, useLeaveGuard } from '@/northcx/shared/Form';
import { agentName, countOf, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ListHeading, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { api } from './api';
import { useActions, useAgentTemplates } from './data';
import {
  actionsForTemplate,
  agentIdFrom,
  describeParameter,
  missingFor,
  picksAction,
} from './utils';

const WIDE = { width: '100%' };

interface TemplateFormProps {
  actions: NorthCXAction[];
  onCancel: () => void;
  onMade: (id: string) => Promise<unknown>;
  template: NorthCXAgentTemplate;
}

const TemplateForm = memo<TemplateFormProps>(({ actions, onCancel, onMade, template }) => {
  const { audience, description, parameters } = template;
  const offered = actionsForTemplate(template, actions);
  const [name, setName] = useState(template.title);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      parameters
        .filter((one) => !picksAction(one) || offered.some((action) => action.name === one.default))
        .map((one) => [one.name, one.default ?? '']),
    ),
  );
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const release = useLeaveGuard(touched);

  const id = agentIdFrom(name);
  const missing = missingFor(template, actions);
  const cannotPick = parameters.some(picksAction) && offered.length === 0;
  const unfilled = parameters.some(
    (one) => (one.required || picksAction(one)) && !values[one.name]?.trim(),
  );
  const change = (parameter: string, value: string) => {
    setTouched(true);
    setValues((all) => ({ ...all, [parameter]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!id) return;
    setSaving(true);
    setFailure(undefined);
    try {
      const { passed } = await api.createAgent({
        id,
        note: `Made from the template ${template.title}`,
        params: values,
        template: template.id,
      });
      release();
      toast.success(
        passed === null
          ? `Version 1 of the ${agentName(id)} is saved. Its tests still have to run.`
          : passed
            ? `Version 1 of the ${agentName(id)} is saved and passed its tests.`
            : `Version 1 of the ${agentName(id)} is saved, but did not pass all its tests.`,
      );
      await onMade(id);
    } catch (e) {
      setFailure((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Pane>
      <Hint>{description}</Hint>
      {missing.length > 0 || cannotPick ? (
        <Flexbox gap={8}>
          <Heading>This server cannot run it yet</Heading>
          <Hint>
            {missing.length > 0
              ? `It needs ${countOf(missing.length, 'action')} your server does not have: ${missing.map(humanize).join(', ')}.`
              : 'It needs an action of yours to work with, such as looking up an order, and your server has none.'}{' '}
            An administrator can connect a shop or another system under Connections.
          </Hint>
        </Flexbox>
      ) : (
        <Flexbox as={'form'} gap={20} onSubmit={submit}>
          <Field
            hint={id ? undefined : 'Use at least two letters from A to Z.'}
            label={'Name of the agent'}
          >
            <Input
              autoComplete={'off'}
              maxLength={40}
              value={name}
              onChange={(e) => {
                setTouched(true);
                setName(e.target.value);
              }}
            />
          </Field>
          {parameters.map((one) => (
            <Field
              key={one.name}
              label={describeParameter(one)}
              hint={
                picksAction(one)
                  ? 'Only actions that read something, or that have their own rule for asking a person, are listed.'
                  : undefined
              }
            >
              {picksAction(one) ? (
                <Select
                  placeholder={'Choose an action'}
                  style={WIDE}
                  value={values[one.name]}
                  options={offered.map((action) => ({
                    label: humanize(action.name),
                    value: action.name,
                  }))}
                  onChange={(value) => change(one.name, String(value))}
                />
              ) : (
                <Input
                  maxLength={300}
                  value={values[one.name] ?? ''}
                  onChange={(e) => change(one.name, e.target.value)}
                />
              )}
            </Field>
          ))}
          <Hint>
            This saves a first version and runs the tests that come with it.{' '}
            {audience === 'staff' ? 'Your team' : 'Customers'} cannot use it until you make it live.
          </Hint>
          <FormError>{failure}</FormError>
          <Flexbox horizontal gap={8}>
            <Button
              disabled={!id || unfilled}
              htmlType={'submit'}
              loading={saving}
              type={'primary'}
            >
              Make the agent
            </Button>
            <Button disabled={saving} onClick={onCancel}>
              Cancel
            </Button>
          </Flexbox>
        </Flexbox>
      )}
    </Pane>
  );
});

interface AgentNewProps {
  /** The template that is open. */
  chosen?: string;
  onChoose: (template?: string) => void;
  onLeave: () => void;
  onMade: (id: string) => Promise<unknown>;
}

/** A new agent, from one of the ready-made ones. */
export const AgentNew = memo<AgentNewProps>(({ chosen, onChoose, onLeave, onMade }) => {
  const actions = useActions();
  const templates = useAgentTemplates();
  const failed = [actions, templates].find(({ data, error }) => error && !data);
  if (failed)
    return (
      <LoadError error={failed.error} onRetry={() => [actions.mutate(), templates.mutate()]} />
    );
  if (!actions.data || !templates.data) return <Loading debugId={'NorthCXAgentTemplates'} />;

  const all = templates.data;
  const { data: catalog } = actions;
  const customers = all.filter(({ audience }) => audience === 'customer');
  const staff = all.filter(({ audience }) => audience === 'staff');
  const template = all.find(({ id }) => id === chosen) ?? customers[0] ?? staff[0];

  const rows = (some: NorthCXAgentTemplate[]) => (
    <Rows>
      {some.map((one) => (
        <Row
          actor={'agent'}
          icon={one.audience === 'staff' ? UsersIcon : HeadsetIcon}
          key={one.id}
          selected={one === template}
          title={one.title}
          onSelect={() => onChoose(one.id)}
        >
          <RowMeta>
            {missingFor(one, catalog).length > 0
              ? 'Needs an action you do not have'
              : one.description}
          </RowMeta>
        </Row>
      ))}
    </Rows>
  );

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={template?.id}
      listLabel={'Ready-made agents'}
      panelLabel={''}
      title={template?.title ?? ''}
      list={
        <div style={{ minHeight: 0, overflowY: 'auto' }}>
          {customers.length > 0 && <ListHeading>For customers</ListHeading>}
          {rows(customers)}
          {staff.length > 0 && <ListHeading>For your team</ListHeading>}
          {rows(staff)}
        </div>
      }
      tools={
        <Flexbox gap={10}>
          <Heading>New agent</Heading>
          <Hint>
            Start from a ready-made agent. You can change its instructions and actions later.
          </Hint>
          <Button onClick={onLeave}>All agents</Button>
        </Flexbox>
      }
      onBack={() => onChoose()}
    >
      {template && (
        <TemplateForm
          actions={catalog}
          key={template.id}
          template={template}
          onCancel={onLeave}
          onMade={onMade}
        />
      )}
    </SplitView>
  );
});
