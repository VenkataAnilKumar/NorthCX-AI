// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { answer, fetchMock, KEY, mockAgentServer, SERVER } from '@/server/northcx/shared/testing';

import { AutomationsApi } from './api';

const service = new AutomationsApi(SERVER, KEY);

mockAgentServer();

describe('AutomationsApi', () => {
  it('returns only what the app offers from what automations can use', async () => {
    const offered = {
      agents: ['support'],
      assistants: [],
      destinations: ['team'],
      events: [],
      reports: ['quality'],
    };
    answer({ ...offered, kinds: ['tool'], tools: [{ effect: 'write', name: 'issue_refund' }] });
    await expect(service.automationCatalog()).resolves.toEqual(offered);
  });

  it('shows a signing secret only to someone who asks for a new one', async () => {
    answer({ id: 'weekly', version: 1, webhookSecret: 'shh' });
    const definition = {
      id: 'weekly',
      name: 'Weekly',
      steps: [{ id: 'figures', kind: 'report', report: 'quality' }],
      trigger: { type: 'webhook' as const },
    };
    await expect(service.saveAutomation(definition, true)).resolves.toEqual({
      id: 'weekly',
      version: 1,
    });
    await service.saveAutomation(definition, false);
    expect(fetchMock.mock.calls.map(([url, init]) => [init?.method, String(url)])).toEqual([
      ['POST', 'http://northcx.test:8010/v1/automations'],
      ['PUT', 'http://northcx.test:8010/v1/automations/weekly'],
    ]);
    await expect(service.newAutomationSecret('weekly')).resolves.toEqual({ secret: 'shh' });
    expect(String(fetchMock.mock.calls[2][0])).toBe(
      'http://northcx.test:8010/v1/automations/weekly/secret',
    );
  });
});
