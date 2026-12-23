import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  appEnv: {
    APP_URL: 'https://app.example.com',
    EDGE_URL: undefined as string | undefined,
    NORTHCX_URL: undefined as string | undefined,
  },
}));

vi.mock('@/envs/app', () => ({ appEnv: mocks.appEnv }));

const { getFileProxyUrl } = await import('./index');

describe('getFileProxyUrl', () => {
  afterEach(() => {
    mocks.appEnv.APP_URL = 'https://app.example.com';
    mocks.appEnv.EDGE_URL = undefined;
    mocks.appEnv.NORTHCX_URL = undefined;
  });

  it('prefers EDGE_URL over NORTHCX_URL', () => {
    mocks.appEnv.EDGE_URL = 'https://edge.example.com/';
    mocks.appEnv.NORTHCX_URL = 'https://example.com';

    expect(getFileProxyUrl('file_1')).toBe('https://edge.example.com/f/file_1');
  });

  it('builds the link on APP_URL when NORTHCX_URL is not set', () => {
    expect(getFileProxyUrl('file_1')).toBe('https://app.example.com/f/file_1');
  });

  it('builds the link on NORTHCX_URL when it is set', () => {
    mocks.appEnv.NORTHCX_URL = 'https://example.com';

    expect(getFileProxyUrl('file_1')).toBe('https://example.com/f/file_1');
  });

  it('drops a trailing slash from the base', () => {
    mocks.appEnv.NORTHCX_URL = 'https://example.com/';

    expect(getFileProxyUrl('file_1')).toBe('https://example.com/f/file_1');
  });
});
