import { describe, expect, it } from 'vitest';

import {
  ExecAgentSchema,
  ExecAgentsSchema,
  foldLegacyUserMessageFields,
  MAX_EXEC_AGENTS_TASKS,
} from './execSchemas';

const quote = { content: 'Quoted reply', id: 'selection-1', source: 'text' as const };
const page = { content: 'Selected paragraph', id: 'page-selection-1', pageId: 'page-1' };

it('reserves webhook ingress for the server in both single and batch exec', () => {
  const task = { agentId: 'agent-1', prompt: 'Hello', trigger: 'webhook' };
  expect(ExecAgentSchema.safeParse(task).success).toBe(false);
  expect(ExecAgentsSchema.safeParse({ tasks: [task] }).success).toBe(false);
});

describe('foldLegacyUserMessageFields', () => {
  it('folds the deprecated top-level selections into userMessage.metadata', () => {
    const input = ExecAgentSchema.parse({
      agentId: 'agent-1',
      contextSelections: [quote],
      pageSelections: [page],
      prompt: 'Explain this',
    });

    const folded = foldLegacyUserMessageFields(input);

    expect(folded).not.toHaveProperty('contextSelections');
    expect(folded).not.toHaveProperty('pageSelections');
    expect(folded.userMessage).toEqual({
      metadata: { contextSelections: [quote], pageSelections: [page] },
    });
  });

  it('lets userMessage win when a client sends both shapes', () => {
    const newer = { ...quote, content: 'Newer quote' };
    const input = ExecAgentSchema.parse({
      agentId: 'agent-1',
      contextSelections: [quote],
      prompt: 'Explain this',
      userMessage: { editorData: { root: {} }, metadata: { contextSelections: [newer] } },
    });

    expect(foldLegacyUserMessageFields(input).userMessage).toEqual({
      editorData: { root: {} },
      metadata: { contextSelections: [newer] },
    });
  });

  it('leaves a request without legacy fields untouched', () => {
    const input = ExecAgentSchema.parse({ agentId: 'agent-1', prompt: 'Hello' });

    expect(foldLegacyUserMessageFields(input)).toEqual(input);
  });

  it('strips server-owned fields a client puts in userMessage.metadata', () => {
    const input = ExecAgentSchema.parse({
      agentId: 'agent-1',
      prompt: 'Hello',
      userMessage: {
        metadata: { agentSender: { id: 'agt_x' }, contextSelections: [quote], trigger: 'bot' },
      },
    });

    expect(input.userMessage).toEqual({ metadata: { contextSelections: [quote] } });
  });
});

describe('ExecAgentsSchema', () => {
  const task = { agentId: 'agent-1', prompt: 'Hello' };

  it('accepts a batch up to the task limit', () => {
    const tasks = Array.from({ length: MAX_EXEC_AGENTS_TASKS }, () => task);
    expect(ExecAgentsSchema.safeParse({ tasks }).success).toBe(true);
  });

  it('rejects a batch over the task limit', () => {
    const tasks = Array.from({ length: MAX_EXEC_AGENTS_TASKS + 1 }, () => task);
    expect(ExecAgentsSchema.safeParse({ tasks }).success).toBe(false);
  });
});
