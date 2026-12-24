// @vitest-environment node
import { expect, it } from 'vitest';

import { fetchMock, KEY, mockAgentServer, SERVER } from '@/server/northcx/shared/testing';

import { AlertsApi } from './api';

const service = new AlertsApi(SERVER, KEY);

mockAgentServer();

it('changes one rule, with its name in the address and only its values in the body', async () => {
  fetchMock.mockImplementation(async () => new Response('{}'));
  await service.saveAlertRule({
    minSamples: 3,
    name: 'error rate/1',
    on: true,
    threshold: 0.1,
    windowMinutes: 1440,
  });
  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toBe(`${SERVER}/v1/alerts/rules/error%20rate%2F1`);
  expect(init?.method).toBe('PUT');
  expect(JSON.parse(String(init?.body))).toEqual({
    minSamples: 3,
    on: true,
    threshold: 0.1,
    windowMinutes: 1440,
  });
});
