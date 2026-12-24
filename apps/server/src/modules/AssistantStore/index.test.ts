// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EdgeConfig } from '@/server/services/edgeConfig';

import { AssistantStore } from './index';

const baseURL = 'https://agents.example.com/index';

vi.mock('@/server/services/edgeConfig', () => {
  const EdgeConfigMock = vi.fn();
  // @ts-expect-error: static mock for isEnabled
  EdgeConfigMock.isEnabled = vi.fn();
  EdgeConfigMock.prototype.getAgentRestrictions = vi.fn();
  return { EdgeConfig: EdgeConfigMock };
});

describe('AssistantStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    // @ts-expect-error
    global.fetch = undefined;
  });

  it('is empty and calls nobody when no index is set', async () => {
    global.fetch = vi.fn();
    const agentMarket = new AssistantStore();

    expect(await agentMarket.getAgentIndex()).toEqual([]);
    expect(await agentMarket.getAgent('agent-123')).toBeUndefined();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('should return empty agents array with schema version when fetch fails', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('fetch failed'));
    const store = new AssistantStore(baseURL);
    const result = await store.getAgentIndex();
    expect(result).toEqual([]);
  });

  it('should handle fetch error and return empty agents with schema version when error.ok is false', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      text: () => Promise.resolve('Error'),
    });
    const store = new AssistantStore(baseURL);
    const result = await store.getAgentIndex();
    expect(result).toEqual([]);
  });

  it('should filter agents by whitelist when EdgeConfig is enabled', async () => {
    const mockAgents = {
      agents: [
        { identifier: 'agent1', meta: {}, author: '', createAt: '', createdAt: '', homepage: '' },
        { identifier: 'agent2', meta: {}, author: '', createAt: '', createdAt: '', homepage: '' },
      ],
      schemaVersion: 1,
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ ...mockAgents }),
      clone: () => ({ json: () => Promise.resolve({ ...mockAgents }) }),
    });

    // @ts-expect-error
    EdgeConfig.isEnabled.mockReturnValue(true);

    const store = new AssistantStore(baseURL);
    (EdgeConfig as any).prototype.getAgentRestrictions.mockResolvedValue({
      whitelist: ['agent1'],
      blacklist: undefined,
    });

    const result = await store.getAgentIndex();

    expect(result).toHaveLength(1);
    expect(result[0].identifier).toBe('agent1');
  });

  it('should filter agents by blacklist when EdgeConfig is enabled and no whitelist', async () => {
    const mockAgents = {
      agents: [
        { identifier: 'agent1', meta: {}, author: '', createAt: '', createdAt: '', homepage: '' },
        { identifier: 'agent2', meta: {}, author: '', createAt: '', createdAt: '', homepage: '' },
      ],
      schemaVersion: 1,
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ ...mockAgents }),
      clone: () => ({ json: () => Promise.resolve({ ...mockAgents }) }),
    });

    // @ts-expect-error
    EdgeConfig.isEnabled.mockReturnValue(true);

    const store = new AssistantStore(baseURL);
    (EdgeConfig as any).prototype.getAgentRestrictions.mockResolvedValue({
      whitelist: undefined,
      blacklist: ['agent2'],
    });

    const result = await store.getAgentIndex();

    expect(result).toHaveLength(1);
    expect(result[0].identifier).toBe('agent1');
  });

  it('reads one agent from its own file', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ identifier: 'agent-123' }));
    global.fetch = fetchMock;

    expect(await new AssistantStore(baseURL).getAgent('agent-123')).toEqual({
      identifier: 'agent-123',
    });
    expect(fetchMock).toHaveBeenCalledWith(`${baseURL}/agent-123.en-US.json`, expect.anything());
  });

  it('should throw error for unexpected error in getAgentIndex', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('something else'));
    const store = new AssistantStore(baseURL);

    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(store.getAgentIndex()).rejects.toThrow('something else');
  });
});
