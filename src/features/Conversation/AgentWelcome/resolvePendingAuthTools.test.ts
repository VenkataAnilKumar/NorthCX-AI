import { describe, expect, it } from 'vitest';

import type { ComposioServer } from '@/store/tool/slices/composioStore';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';

import { resolvePendingAuthTools } from './resolvePendingAuthTools';

const BASE_INPUT = {
  composioEnabled: true,
  composioInitialized: true,
  composioServers: [] as ComposioServer[],
};

const gmail = (status: ComposioServerStatus): ComposioServer => ({
  appSlug: 'GMAIL',
  authConfigId: 'auth-gmail',
  connectedAccountId: 'account-gmail',
  createdAt: 1,
  identifier: 'gmail',
  label: 'Gmail',
  status,
});

describe('resolvePendingAuthTools', () => {
  it('lists each app that was never connected once, in plugin order', () => {
    const result = resolvePendingAuthTools({
      ...BASE_INPUT,
      plugins: ['slack', 'northcx-web-browsing', 'gmail', 'slack'],
    });

    expect(result.map((tool) => tool.identifier)).toEqual(['slack', 'gmail']);
  });

  it('keeps an app whose sign-in was started but not finished', () => {
    const server = gmail(ComposioServerStatus.PENDING_AUTH);
    const result = resolvePendingAuthTools({
      ...BASE_INPUT,
      composioServers: [server],
      plugins: ['gmail'],
    });

    expect(result).toMatchObject([{ identifier: 'gmail', server }]);
  });

  it('leaves out a connected app', () => {
    const result = resolvePendingAuthTools({
      ...BASE_INPUT,
      composioServers: [gmail(ComposioServerStatus.ACTIVE)],
      plugins: ['gmail'],
    });

    expect(result).toEqual([]);
  });

  it.each([{ composioEnabled: false }, { composioInitialized: false }])(
    'reports nothing while the connections are not known: %o',
    (state) => {
      expect(resolvePendingAuthTools({ ...BASE_INPUT, ...state, plugins: ['gmail'] })).toEqual([]);
    },
  );
});
