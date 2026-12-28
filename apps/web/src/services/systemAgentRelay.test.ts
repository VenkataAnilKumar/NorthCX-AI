import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { lambdaClient } from '@/libs/trpc/client';
import { oneShotRelay } from '@/services/llmRelay';
import { useUserStore } from '@/store/user';

import { expertiseService } from './expertise';
import { taskService } from './task';

vi.mock('@/libs/trpc/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  lambdaClient: {
    expertise: {
      draftDomain: { mutate: vi.fn(async () => ({})) },
      draftRule: { mutate: vi.fn(async () => ({})) },
      draftRuleGroup: { mutate: vi.fn(async () => ({})) },
      distillRules: { mutate: vi.fn(async () => ({})) },
      judgeRuleDirections: { mutate: vi.fn(async () => ({ judged: 0 })) },
    },
    task: {
      analyzeIntent: { mutate: vi.fn(async () => ({})) },
      synthesizeInstruction: { mutate: vi.fn(async () => ({})) },
    },
  },
}));
vi.mock('@/services/llmRelay', () => ({
  buildLlmExecutorDeclaration: vi.fn(() => ({ providers: ['ollama', 'lmstudio'] })),
  oneShotRelay: { run: vi.fn() },
}));

const RELAY = {
  channel: 'llmcall:user-1:abcdefgh',
  headers: {
    'x-northcx-client-id': 'tab-1',
    'x-northcx-llm-relay-channel': 'llmcall:user-1:abcdefgh',
  },
};
const RELAY_OPTIONS = { context: { llmRelayHeaders: RELAY.headers } };

// These browser entries reach server tasks (AiGenerationService) that run on a
// system-agent model. With that model on a device-only provider the server
// relays the call back to the requesting tab — which only works when the
// request names the channel this tab subscribed; without it the server answers
// `no_executor` (no_client_request).
describe('system-agent browser entries and the one-shot relay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(oneShotRelay.run).mockImplementation(async (_provider, request) => request(RELAY));
    act(() => {
      useUserStore.setState({
        settings: {
          systemAgent: {
            expertise: { enabled: true, model: 'qwen3-1.7b', provider: 'lmstudio' },
            taskDraft: { enabled: true, model: 'qwen3:1.7b', provider: 'ollama' },
          },
        } as any,
      });
    });
  });

  describe('task drafting model', () => {
    it('analyzeIntent', async () => {
      const params = { instruction: 'ship it' };
      await taskService.analyzeIntent(params);

      expect(oneShotRelay.run).toHaveBeenCalledWith('ollama', expect.any(Function));
      expect(lambdaClient.task.analyzeIntent.mutate).toHaveBeenCalledWith(params, RELAY_OPTIONS);
    });

    it('synthesizeInstruction', async () => {
      const params = { answers: [], instruction: 'ship it' };
      await taskService.synthesizeInstruction(params);

      expect(oneShotRelay.run).toHaveBeenCalledWith('ollama', expect.any(Function));
      expect(lambdaClient.task.synthesizeInstruction.mutate).toHaveBeenCalledWith(
        params,
        RELAY_OPTIONS,
      );
    });
  });

  describe('expertise model (rules, domains)', () => {
    it('draftRule', async () => {
      const params = { brief: 'be brief', groups: [] };
      await expertiseService.draftRule(params);

      expect(oneShotRelay.run).toHaveBeenCalledWith('lmstudio', expect.any(Function));
      expect(lambdaClient.expertise.draftRule.mutate).toHaveBeenCalledWith(params, RELAY_OPTIONS);
    });

    it('draftRuleGroup', async () => {
      await expertiseService.draftRuleGroup('a group');

      expect(oneShotRelay.run).toHaveBeenCalledWith('lmstudio', expect.any(Function));
      expect(lambdaClient.expertise.draftRuleGroup.mutate).toHaveBeenCalledWith(
        { brief: 'a group' },
        RELAY_OPTIONS,
      );
    });

    it('distillRules', async () => {
      const params = { agentId: 'agt', sources: [] } as any;
      await expertiseService.distillRules(params);

      expect(oneShotRelay.run).toHaveBeenCalledWith('lmstudio', expect.any(Function));
      expect(lambdaClient.expertise.distillRules.mutate).toHaveBeenCalledWith(
        params,
        RELAY_OPTIONS,
      );
    });

    it('judgeRuleDirections', async () => {
      await expertiseService.judgeRuleDirections(['l1']);

      expect(oneShotRelay.run).toHaveBeenCalledWith('lmstudio', expect.any(Function));
      expect(lambdaClient.expertise.judgeRuleDirections.mutate).toHaveBeenCalledWith(
        { lessonIds: ['l1'] },
        RELAY_OPTIONS,
      );
    });

    it('draftDomain', async () => {
      const params = { agentId: 'agt', brief: 'brief' };
      await expertiseService.draftDomain(params);

      expect(oneShotRelay.run).toHaveBeenCalledWith('lmstudio', expect.any(Function));
      expect(lambdaClient.expertise.draftDomain.mutate).toHaveBeenCalledWith(params, RELAY_OPTIONS);
    });
  });
});
