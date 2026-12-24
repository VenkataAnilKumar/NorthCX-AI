// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  answer,
  failure,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { PeopleApi } from './api';

const service = new PeopleApi(SERVER, KEY);

mockAgentServer();

describe('PeopleApi', () => {
  it('marks the key of the person who asks', async () => {
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        new URL(String(url)).pathname === '/v1/me'
          ? { keyId: 'k2', name: 'Ben' }
          : { keys: [{ id: 'k1' }, { id: 'k2' }], roles: {} },
      ),
    );

    await expect(service.accessKeys()).resolves.toEqual([
      { id: 'k1', mine: false },
      { id: 'k2', mine: true },
    ]);
  });

  it('hands over the secret of a new key, and only that', async () => {
    answer({ id: 'k3', key: 'ncx_k3_secret', name: 'Cy', prefix: 'ncx_k3', role: 'viewer' }, 201);

    await expect(
      service.createAccessKey({ expiresInDays: 30, name: 'Cy', role: 'viewer' }),
    ).resolves.toEqual({ id: 'k3', name: 'Cy', secret: 'ncx_k3_secret' });

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/keys');
    expect(JSON.parse(init.body as string)).toEqual({
      expiresInDays: 30,
      name: 'Cy',
      role: 'viewer',
    });
  });

  it('removes a key, and says why NorthCX refuses to', async () => {
    answer({ id: 'k1' });
    await expect(service.removeAccessKey('k/1')).resolves.toBeUndefined();
    expect(sent()).toMatchObject({
      init: { method: 'POST' },
      url: 'http://northcx.test:8010/v1/keys/k%2F1/revoke',
    });

    answer({ error: { message: 'This is the last active admin key' } }, 409);
    await expect(failure(service.removeAccessKey('k1'))).resolves.toMatchObject({
      message: 'This is the last active admin key',
      status: 409,
    });
  });
});
