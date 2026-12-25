// @vitest-environment node
import { MarketSDK } from '@lobehub/market-sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateTrustedClientToken } from '@/libs/trusted-client';

import {
  MarketService,
  NORTHCX_SKILL_DISCOVERY_CONCURRENCY,
  NORTHCX_SKILL_DISCOVERY_TIMEOUT_MS,
} from './index';

// Mock dependencies before importing the module under test
vi.mock('@lobehub/market-sdk', () => {
  const MarketSDK = vi.fn(function () {
    return {
      auth: {
        exchangeOAuthToken: vi.fn(),
        getOAuthHandoff: vi.fn(),
        getUserInfo: vi.fn(),
      },
      connect: {
        listConnections: vi.fn(),
      },
      headers: {},
      plugins: {
        runBuildInTool: vi.fn(),
      },
      skills: {
        callTool: vi.fn(),
        listLiveTools: vi.fn(),
        listTools: vi.fn(),
      },
      user: {
        getUserInfo: vi.fn(),
      },
    };
  });
  return { MarketAPIError: class extends Error {}, MarketSDK };
});

vi.mock('@/libs/trusted-client', () => ({
  generateTrustedClientToken: vi.fn(),
  getTrustedClientTokenForSession: vi.fn(),
}));

vi.mock('debug', () => ({
  default: vi.fn(() => vi.fn()),
}));

describe('MarketService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create MarketSDK with no options by default', () => {
      new MarketService();
      expect(MarketSDK).toHaveBeenCalledWith(
        expect.objectContaining({
          accessToken: undefined,
          trustedClientToken: undefined,
        }),
      );
    });

    it('should pass accessToken to MarketSDK', () => {
      new MarketService({ accessToken: 'my-token' });
      expect(MarketSDK).toHaveBeenCalledWith(expect.objectContaining({ accessToken: 'my-token' }));
    });

    it('should use provided trustedClientToken directly', () => {
      new MarketService({ trustedClientToken: 'pre-generated-token' });
      expect(MarketSDK).toHaveBeenCalledWith(
        expect.objectContaining({ trustedClientToken: 'pre-generated-token' }),
      );
    });

    it('should generate trustedClientToken from userInfo when no trustedClientToken', () => {
      const userInfo = { userId: 'user-1' } as any;
      (generateTrustedClientToken as any).mockReturnValue('generated-token');

      new MarketService({ userInfo });

      expect(generateTrustedClientToken).toHaveBeenCalledWith(userInfo);
      expect(MarketSDK).toHaveBeenCalledWith(
        expect.objectContaining({ trustedClientToken: 'generated-token' }),
      );
    });

    it('should prefer trustedClientToken over generating from userInfo', () => {
      const userInfo = { userId: 'user-1' } as any;

      new MarketService({ trustedClientToken: 'explicit-token', userInfo });

      expect(generateTrustedClientToken).not.toHaveBeenCalled();
      expect(MarketSDK).toHaveBeenCalledWith(
        expect.objectContaining({ trustedClientToken: 'explicit-token' }),
      );
    });

    it('should pass clientCredentials to MarketSDK', () => {
      new MarketService({
        clientCredentials: { clientId: 'client-id', clientSecret: 'client-secret' },
      });
      expect(MarketSDK).toHaveBeenCalledWith(
        expect.objectContaining({
          clientId: 'client-id',
          clientSecret: 'client-secret',
        }),
      );
    });
  });

  describe('proxyOAuthRequest', () => {
    /** @example A trusted server request reaches the provider proxy without exposing OAuth tokens. */
    it('forwards provider path, parameters, body, and trusted identity to Market', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: { viewer: { login: 'octocat' } } }), {
          headers: { 'Content-Type': 'application/json' },
          status: 200,
        }),
      );
      vi.stubGlobal('fetch', fetchMock);
      vi.mocked(generateTrustedClientToken).mockReturnValue('trusted-user-token');

      try {
        const service = new MarketService({ userInfo: { userId: 'user-1' } });
        await expect(
          service.proxyOAuthRequest({
            body: { query: 'query { viewer { login } }' },
            endpoint: '/graphql',
            method: 'POST',
            parameters: [
              { in: 'header', name: 'Accept', value: 'application/vnd.github+json' },
              { in: 'header', name: 'x-lobe-trust-token', value: 'untrusted-override' },
              { in: 'query', name: 'preview', value: 1 },
            ],
            provider: 'github',
          }),
        ).resolves.toEqual({
          data: { data: { viewer: { login: 'octocat' } } },
          status: 200,
        });

        const [url, init] = fetchMock.mock.calls[0];
        expect(String(url)).toBe(
          'https://marketplace.invalid/api/v1/proxy/github/graphql?preview=1',
        );
        expect(init).toEqual({
          body: JSON.stringify({ query: 'query { viewer { login } }' }),
          headers: {
            'Accept': 'application/vnd.github+json',
            'Accept-Encoding': 'identity',
            'Content-Type': 'application/json',
            'x-lobe-trust-token': 'trusted-user-token',
          },
          method: 'POST',
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('executeNorthCXSkill', () => {
    it('should return success result with string content', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockResolvedValue({ data: 'tool result', success: true });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: { query: 'test' },
        provider: 'my-provider',
        toolName: 'search',
      });

      expect(mockCallTool).toHaveBeenCalledWith(
        'my-provider',
        {
          args: { query: 'test' },
          tool: 'search',
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
      expect(result).toEqual({ content: 'tool result', success: true });
    });

    it('should serialize non-string data to JSON', async () => {
      const service = new MarketService();
      const responseData = { items: ['a', 'b'] };
      const mockCallTool = vi.fn().mockResolvedValue({ data: responseData, success: true });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: {},
        provider: 'provider',
        toolName: 'listItems',
      });

      expect(result.content).toBe(JSON.stringify(responseData));
      expect(result.success).toBe(true);
    });

    it('should return error result when an exception is thrown', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockRejectedValue(new Error('Network error'));
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: {},
        provider: 'provider',
        toolName: 'failTool',
      });

      expect(result).toEqual({
        content: 'Network error',
        error: { code: 'NORTHCX_SKILL_ERROR', message: 'Network error' },
        success: false,
      });
    });

    it('should abort and return an error when skill execution times out', async () => {
      vi.useFakeTimers();
      const service = new MarketService();
      let signal: AbortSignal | undefined;
      const mockCallTool = vi
        .fn()
        .mockImplementation((_provider: string, _params: unknown, options?: RequestInit) => {
          signal = options?.signal ?? undefined;
          return new Promise(() => {});
        });
      (service as any).market.skills.callTool = mockCallTool;

      try {
        const resultPromise = service.executeNorthCXSkill({
          args: {},
          provider: 'github',
          timeoutMs: 1000,
          toolName: 'runCommand',
        });

        await vi.advanceTimersByTimeAsync(1000);

        await expect(resultPromise).resolves.toEqual({
          content: 'NorthCX Skill execution timed out after 1000ms',
          error: {
            code: 'NORTHCX_SKILL_TIMEOUT',
            message: 'NorthCX Skill execution timed out after 1000ms',
          },
          success: false,
        });
        expect(signal?.aborted).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('should return error result when the skill call response is unsuccessful', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockResolvedValue({
        data: null,
        error: { code: 'POSTHOG_QUERY_FAILED', message: 'Query failed' },
        success: false,
      });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: { query: 'select * from events' },
        provider: 'posthog',
        toolName: 'query',
      });

      expect(result).toEqual({
        content: 'Query failed',
        error: { code: 'POSTHOG_QUERY_FAILED', message: 'Query failed' },
        success: false,
      });
    });

    it('should use response data as the failure message when no structured error is provided', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockResolvedValue({
        data: 'PostHog query timed out',
        success: false,
      });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: { query: 'select * from events' },
        provider: 'posthog',
        toolName: 'query',
      });

      expect(result).toEqual({
        content: 'PostHog query timed out',
        error: { code: 'NORTHCX_SKILL_ERROR', message: 'PostHog query timed out' },
        success: false,
      });
    });

    it('should stringify response data objects as the failure message', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockResolvedValue({
        data: { detail: 'PostHog query timed out', status: 504 },
        success: false,
      });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: { query: 'select * from events' },
        provider: 'posthog',
        toolName: 'query',
      });

      const message = JSON.stringify({ detail: 'PostHog query timed out', status: 504 });
      expect(result).toEqual({
        content: message,
        error: { code: 'NORTHCX_SKILL_ERROR', message },
        success: false,
      });
    });

    it('should keep error_description when Market rejects the request with a flat auth error', async () => {
      const service = new MarketService();
      const authError = Object.assign(new Error('invalid_trust_token'), {
        errorBody: { error: 'invalid_trust_token', error_description: 'Token expired' },
        status: 401,
      });
      (service as any).market.skills.callTool = vi.fn().mockRejectedValue(authError);

      const result = await service.executeNorthCXSkill({
        args: {},
        provider: 'notion',
        toolName: 'notion-fetch',
      });

      expect(result).toEqual({
        content: JSON.stringify({
          error: 'invalid_trust_token',
          error_description: 'Token expired',
        }),
        error: { code: 'invalid_trust_token', message: 'invalid_trust_token: Token expired' },
        success: false,
      });
    });

    it('should use a generic failure message when an unsuccessful response has no detail', async () => {
      const service = new MarketService();
      const mockCallTool = vi.fn().mockResolvedValue({
        data: null,
        success: false,
      });
      (service as any).market.skills.callTool = mockCallTool;

      const result = await service.executeNorthCXSkill({
        args: {},
        provider: 'posthog',
        toolName: 'query',
      });

      expect(result).toEqual({
        content: 'NorthCX Skill call failed',
        error: { code: 'NORTHCX_SKILL_ERROR', message: 'NorthCX Skill call failed' },
        success: false,
      });
    });
  });

  describe('listSkillTools', () => {
    it('should use live tool discovery when available', async () => {
      const service = new MarketService();
      const liveResponse = {
        instruction: 'Use live PostHog tools.',
        tools: [{ inputSchema: { type: 'object' }, name: 'query' }],
      };
      (service as any).market.skills.listLiveTools = vi.fn().mockResolvedValue(liveResponse);
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({ tools: [] });

      await expect(service.listSkillTools('posthog')).resolves.toEqual({
        ...liveResponse,
        source: 'live',
      });

      expect((service as any).market.skills.listLiveTools).toHaveBeenCalledWith('posthog');
      expect((service as any).market.skills.listTools).not.toHaveBeenCalled();
    });

    it('should fall back to static tools when live discovery throws', async () => {
      const service = new MarketService();
      const staticResponse = {
        tools: [{ inputSchema: { type: 'object' }, name: 'query' }],
      };
      (service as any).market.skills.listLiveTools = vi.fn().mockRejectedValue(new Error('boom'));
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue(staticResponse);

      await expect(service.listSkillTools('posthog')).resolves.toEqual({
        ...staticResponse,
        source: 'static',
      });

      expect((service as any).market.skills.listLiveTools).toHaveBeenCalledWith('posthog');
      expect((service as any).market.skills.listTools).toHaveBeenCalledWith('posthog');
    });

    it('should fall back to static tools when live discovery returns no tools', async () => {
      const service = new MarketService();
      const staticResponse = {
        tools: [{ inputSchema: { type: 'object' }, name: 'query' }],
      };
      (service as any).market.skills.listLiveTools = vi.fn().mockResolvedValue({ tools: [] });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue(staticResponse);

      await expect(service.listSkillTools('posthog')).resolves.toEqual({
        ...staticResponse,
        source: 'static',
      });

      expect((service as any).market.skills.listTools).toHaveBeenCalledWith('posthog');
    });

    it('should fall back to static tools when live discovery returns no response', async () => {
      const service = new MarketService();
      const staticResponse = {
        tools: [{ inputSchema: { type: 'object' }, name: 'query' }],
      };
      (service as any).market.skills.listLiveTools = vi.fn().mockResolvedValue(null);
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue(staticResponse);

      await expect(service.listSkillTools('posthog')).resolves.toEqual({
        ...staticResponse,
        source: 'static',
      });

      expect((service as any).market.skills.listTools).toHaveBeenCalledWith('posthog');
    });
  });

  describe('getNorthCXSkillManifests', () => {
    it('should return empty array when no connections', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi
        .fn()
        .mockResolvedValue({ connections: [] });

      const result = await service.getNorthCXSkillManifests();
      expect(result).toEqual([]);
    });

    it('should return empty array when connections is null/undefined', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi
        .fn()
        .mockResolvedValue({ connections: null });

      const result = await service.getNorthCXSkillManifests();
      expect(result).toEqual([]);
    });

    it('should build manifests for each connected skill', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { icon: '🐦', providerId: 'twitter', providerName: 'Twitter' },
          { icon: '📋', providerId: 'linear', providerName: 'Linear' },
        ],
      });
      (service as any).market.skills.listTools = vi
        .fn()
        .mockImplementation((providerId: string) => {
          if (providerId === 'twitter') {
            return Promise.resolve({
              tools: [
                {
                  description: 'Post a tweet',
                  inputSchema: { properties: { text: { type: 'string' } }, type: 'object' },
                  name: 'postTweet',
                },
              ],
            });
          }
          return Promise.resolve({
            tools: [
              {
                description: 'Create issue',
                inputSchema: { properties: { title: { type: 'string' } }, type: 'object' },
                name: 'createIssue',
              },
            ],
          });
        });

      const manifests = await service.getNorthCXSkillManifests();

      expect(manifests).toHaveLength(2);
      expect(manifests[0]).toEqual({
        api: [
          {
            description: 'Post a tweet',
            name: 'postTweet',
            parameters: { properties: { text: { type: 'string' } }, type: 'object' },
          },
        ],
        identifier: 'twitter',
        meta: {
          avatar: '🐦',
          description: 'NorthCX Skill: X',
          tags: ['northcx-skill', 'twitter'],
          title: 'X',
        },
        type: 'builtin',
      });
    });

    it('should skip connections without providerId', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { icon: '🔗' }, // no providerId
          { icon: '📋', providerId: 'linear', providerName: 'Linear' },
        ],
      });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({
        tools: [{ description: 'Create', inputSchema: {}, name: 'create' }],
      });

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests).toHaveLength(1);
      expect(manifests[0].identifier).toBe('linear');
    });

    it('lists tools only for the requested providers', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { icon: '🐦', providerId: 'twitter', providerName: 'Twitter' },
          { icon: '📋', providerId: 'linear', providerName: 'Linear' },
        ],
      });
      const listTools = vi.fn().mockResolvedValue({
        tools: [{ description: 'Create', inputSchema: {}, name: 'create' }],
      });
      (service as any).market.skills.listTools = listTools;

      const manifests = await service.getNorthCXSkillManifests({ providerIds: ['linear'] });

      expect(manifests.map((m) => m.identifier)).toEqual(['linear']);
      expect(listTools).toHaveBeenCalledTimes(1);
      expect(listTools.mock.calls[0][0]).toBe('linear');
    });

    it('should use the static Notion provider label for manifests', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { icon: 'notion-icon', providerId: 'notion', providerName: 'User Workspace' },
        ],
      });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({
        tools: [{ description: 'Search workspace', inputSchema: {}, name: 'notion-search' }],
      });

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests).toHaveLength(1);
      expect(manifests[0].meta).toMatchObject({
        description: 'NorthCX Skill: Notion',
        title: 'Notion',
      });
    });

    it('should build PostHog manifests from live tool discovery', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [{ icon: 'posthog-icon', providerId: 'posthog', providerName: 'Workspace' }],
      });
      (service as any).market.skills.listLiveTools = vi.fn().mockResolvedValue({
        instruction: 'Use PostHog analytics tools with the connected workspace.',
        tools: [
          {
            description: 'Run a PostHog query',
            inputSchema: { properties: { query: { type: 'string' } }, type: 'object' },
            name: 'query',
          },
        ],
      });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({ tools: [] });

      const manifests = await service.getNorthCXSkillManifests();

      expect((service as any).market.skills.listLiveTools).toHaveBeenCalledWith('posthog', {
        signal: expect.any(AbortSignal),
      });
      expect((service as any).market.skills.listTools).not.toHaveBeenCalled();
      expect(manifests).toHaveLength(1);
      expect(manifests[0]).toMatchObject({
        identifier: 'posthog',
        meta: {
          avatar: 'posthog-icon',
          description: 'NorthCX Skill: PostHog',
          tags: ['northcx-skill', 'posthog'],
          title: 'PostHog',
        },
        systemRole: 'Use PostHog analytics tools with the connected workspace.',
      });
      expect(manifests[0].api[0]).toEqual({
        description: 'Run a PostHog query',
        name: 'query',
        parameters: { properties: { query: { type: 'string' } }, type: 'object' },
      });
    });

    it('should skip connections where listTools returns empty', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [{ icon: '🔗', providerId: 'emptyProvider', providerName: 'Empty' }],
      });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({ tools: [] });

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests).toEqual([]);
    });

    it('should use default avatar when icon is not provided', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [{ providerId: 'noIcon', providerName: 'No Icon' }],
      });
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({
        tools: [{ description: 'Do', inputSchema: {}, name: 'doThing' }],
      });

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests[0].meta.avatar).toBe('🔗');
    });

    it('should return empty array when listConnections throws', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi
        .fn()
        .mockRejectedValue(new Error('Network error'));

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests).toEqual([]);
    });

    it('should time out listConnections and degrade to empty manifests', async () => {
      const service = new MarketService();
      const signal = new AbortController().signal;
      const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(signal);
      const timeoutError = new Error('The operation was aborted due to timeout');
      timeoutError.name = 'TimeoutError';
      (service as any).market.connect.listConnections = vi.fn().mockRejectedValue(timeoutError);

      try {
        const manifests = await service.getNorthCXSkillManifests();

        expect(manifests).toEqual([]);
        expect(timeoutSpy).toHaveBeenCalledWith(NORTHCX_SKILL_DISCOVERY_TIMEOUT_MS);
        expect((service as any).market.connect.listConnections).toHaveBeenCalledWith({ signal });
      } finally {
        timeoutSpy.mockRestore();
      }
    });

    it('should continue building other manifests when one connection fails', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { providerId: 'failing', providerName: 'Failing' },
          { providerId: 'working', providerName: 'Working' },
        ],
      });
      (service as any).market.skills.listTools = vi.fn().mockImplementation((id: string) => {
        if (id === 'failing') return Promise.reject(new Error('Failed'));
        return Promise.resolve({
          tools: [{ description: 'Work', inputSchema: {}, name: 'work' }],
        });
      });

      const manifests = await service.getNorthCXSkillManifests();
      expect(manifests).toHaveLength(1);
      expect(manifests[0].identifier).toBe('working');
    });

    it('should fetch provider tools concurrently and keep connection order', async () => {
      const service = new MarketService();
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [
          { providerId: 'linear', providerName: 'Linear' },
          { providerId: 'github', providerName: 'GitHub' },
        ],
      });
      const pending = new Map<string, (value: unknown) => void>();
      (service as any).market.skills.listTools = vi.fn().mockImplementation(
        (id: string) =>
          new Promise((resolve) => {
            pending.set(id, resolve);
          }),
      );

      const result = service.getNorthCXSkillManifests();

      // A serial loop would only have issued the first request here.
      await vi.waitFor(() =>
        expect((service as any).market.skills.listTools).toHaveBeenCalledTimes(2),
      );

      pending.get('github')!({ tools: [{ description: 'Repo', inputSchema: {}, name: 'repo' }] });
      pending.get('linear')!({ tools: [{ description: 'Issue', inputSchema: {}, name: 'issue' }] });

      const manifests = await result;
      expect(manifests.map((manifest) => manifest.identifier)).toEqual(['linear', 'github']);
    });

    it('should cap how many provider tool lists are fetched at once', async () => {
      const service = new MarketService();
      const connectionCount = NORTHCX_SKILL_DISCOVERY_CONCURRENCY + 3;
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: Array.from({ length: connectionCount }, (_, index) => ({
          providerId: `provider-${index}`,
        })),
      });
      let inFlight = 0;
      let maxInFlight = 0;
      (service as any).market.skills.listTools = vi.fn().mockImplementation(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return { tools: [{ description: 'Do', inputSchema: {}, name: 'do' }] };
      });

      const manifests = await service.getNorthCXSkillManifests();

      expect(manifests).toHaveLength(connectionCount);
      expect(maxInFlight).toBe(NORTHCX_SKILL_DISCOVERY_CONCURRENCY);
    });

    it('should bound each provider request and fall back to static tools on live timeout', async () => {
      const service = new MarketService();
      const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
      const timeoutError = new Error('The operation was aborted due to timeout');
      timeoutError.name = 'TimeoutError';
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [{ providerId: 'posthog', providerName: 'Workspace' }],
      });
      (service as any).market.skills.listLiveTools = vi.fn().mockRejectedValue(timeoutError);
      (service as any).market.skills.listTools = vi.fn().mockResolvedValue({
        tools: [{ description: 'Query', inputSchema: {}, name: 'query' }],
      });

      try {
        const manifests = await service.getNorthCXSkillManifests();

        expect(manifests.map((manifest) => manifest.identifier)).toEqual(['posthog']);
        const signalArg = { signal: expect.any(AbortSignal) };
        expect((service as any).market.skills.listLiveTools).toHaveBeenCalledWith(
          'posthog',
          signalArg,
        );
        expect((service as any).market.skills.listTools).toHaveBeenCalledWith('posthog', signalArg);
        // listConnections + live probe + static fallback each get their own budget.
        expect(timeoutSpy).toHaveBeenCalledTimes(3);
        expect(timeoutSpy).toHaveBeenCalledWith(NORTHCX_SKILL_DISCOVERY_TIMEOUT_MS);
      } finally {
        timeoutSpy.mockRestore();
      }
    });

    it('should report each failed provider through onError', async () => {
      const service = new MarketService();
      const onError = vi.fn();
      const providerError = new Error('Failed');
      (service as any).market.connect.listConnections = vi.fn().mockResolvedValue({
        connections: [{ providerId: 'failing' }, { providerId: 'working' }],
      });
      (service as any).market.skills.listTools = vi
        .fn()
        .mockImplementation((id: string) =>
          id === 'failing'
            ? Promise.reject(providerError)
            : Promise.resolve({ tools: [{ description: 'Work', inputSchema: {}, name: 'work' }] }),
        );

      const manifests = await service.getNorthCXSkillManifests({ onError });

      expect(manifests.map((manifest) => manifest.identifier)).toEqual(['working']);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(providerError, 'failing');
    });

    it('should report a failed connection lookup through onError', async () => {
      const service = new MarketService();
      const onError = vi.fn();
      const lookupError = new Error('The operation was aborted due to timeout');
      (service as any).market.connect.listConnections = vi.fn().mockRejectedValue(lookupError);

      const manifests = await service.getNorthCXSkillManifests({ onError });

      expect(manifests).toEqual([]);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(lookupError);
    });
  });

  describe('getSDK', () => {
    it('should return the underlying MarketSDK instance', () => {
      const service = new MarketService();
      const sdk = service.getSDK();
      expect(sdk).toBe((service as any).market);
    });
  });
});
