import { NorthCXActivatorIdentifier } from '@northcx/builtin-tool-activator';
import type { NorthCXToolManifest } from '@northcx/context-engine';
import type { UIChatMessage } from '@northcx/types';
import { describe, expect, it, vi } from 'vitest';

import { contextEngineering } from './contextEngineering';
import * as factProviders from './contextFactProviders';

vi.mock('@/helpers/parserPlaceholder', () => ({
  HOST_VARIABLE_GENERATORS: {
    random: () => '12345',
    username: () => 'TestUser',
  },
}));

describe('contextEngineering tool discovery stability', () => {
  const discoveryManifests: Record<string, NorthCXToolManifest> = {
    [NorthCXActivatorIdentifier]: {
      api: [{ description: 'Activate tools', name: 'activateTools', parameters: {} }],
      identifier: NorthCXActivatorIdentifier,
      meta: { description: 'Activate tools', title: 'Activator' },
      type: 'builtin',
    },
    'northcx-web-browsing': {
      api: [{ description: 'Crawl a page', name: 'crawlSinglePage', parameters: {} }],
      identifier: 'northcx-web-browsing',
      meta: { description: 'Search and crawl web pages', title: 'Web Browsing' },
      type: 'builtin',
    },
    'northcx-notebook': {
      api: [{ description: 'Create note', name: 'createDocument', parameters: {} }],
      identifier: 'northcx-notebook',
      meta: { description: 'Manage notes', title: 'Notebook' },
      type: 'builtin',
    },
  };

  const baseMessages: UIChatMessage[] = [
    {
      content: 'Check this link',
      createdAt: 1_700_000_000_000,
      id: 'msg-1',
      role: 'user',
      updatedAt: 1_700_000_000_000,
    } as UIChatMessage,
  ];

  it('shows credential usage in the first request without exposing keys or enabling the tool', async () => {
    const listCredentials = vi.fn(async () => [
      {
        description: 'Check staging deployments',
        key: 'private-key',
        name: 'infra CLI',
        type: 'kv-env' as const,
      },
    ]);
    const provider = vi
      .spyOn(factProviders, 'createBrowserContextFactProviders')
      .mockReturnValue({ listCredentials });
    try {
      const params = {
        discoveryManifests: {
          ...discoveryManifests,
          'northcx-creds': {
            api: [],
            identifier: 'northcx-creds',
            meta: { description: 'Manage credentials', title: 'Credentials' },
            type: 'builtin' as const,
          },
        },
        messages: baseMessages,
        model: 'gpt-4o',
        provider: 'openai',
        tools: [NorthCXActivatorIdentifier],
      };
      const first = JSON.stringify(await contextEngineering(params));
      expect(first).toContain('infra CLI');
      expect(first).toContain('Check staging deployments');
      expect(first).not.toMatch(/private-key|<available_credentials>/);
      const disabled = JSON.stringify(
        await contextEngineering({ ...params, disabledPluginIds: ['northcx-creds'] }),
      );
      expect(disabled).not.toContain('infra CLI');
      expect(listCredentials).toHaveBeenCalledTimes(1);
    } finally {
      provider.mockRestore();
    }
  });

  it('keeps <available_tools> unchanged mid-operation when discoveryExcludedToolIds stays anchored', async () => {
    const before = await contextEngineering({
      discoveryExcludedToolIds: [NorthCXActivatorIdentifier],
      discoveryManifests,
      messages: baseMessages,
      model: 'gpt-4o',
      provider: 'openai',
      tools: [NorthCXActivatorIdentifier],
    });

    const after = await contextEngineering({
      discoveryExcludedToolIds: [NorthCXActivatorIdentifier],
      discoveryManifests,
      messages: baseMessages,
      model: 'gpt-4o',
      provider: 'openai',
      tools: [NorthCXActivatorIdentifier, 'northcx-web-browsing'],
    });

    const beforeInjected = before.find(
      (m) =>
        m.role === 'user' &&
        typeof m.content === 'string' &&
        m.content.includes('<available_tools'),
    );
    const afterInjected = after.find(
      (m) =>
        m.role === 'user' &&
        typeof m.content === 'string' &&
        m.content.includes('<available_tools'),
    );

    expect(beforeInjected?.content).toContain('northcx-web-browsing');
    expect(afterInjected?.content).toBe(beforeInjected?.content);
  });
});
