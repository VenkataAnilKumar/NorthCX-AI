import { generateKeyPairSync } from 'node:crypto';

import { SignJWT } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const { authEnvMock } = vi.hoisted(() => ({ authEnvMock: { JWKS_KEY: '' } }));

vi.mock('@/envs/auth', () => ({ authEnv: authEnvMock }));

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateJwk = { ...privateKey.export({ format: 'jwk' }), alg: 'RS256', kid: 'k1', use: 'sig' };

const SITE = 'urn:northcx:site:psite_7f3k9q2mAbCd:https%3A%2F%2Ffieldnotes.app';

const sign = (claims: Record<string, unknown>, aud: string) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setAudience(aud)
    .setSubject('user-1')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);

beforeAll(() => {
  authEnvMock.JWKS_KEY = JSON.stringify({ keys: [privateJwk] });
});

// The website review extension is gone, but tokens it was given before the upgrade may still arrive.
describe('extension-issued review tokens', () => {
  it('are refused as an app session', async () => {
    const { validateOIDCJWT } = await import('./jwt');
    const token = await sign({ client_id: 'northcx-acceptance-extension' }, SITE);

    await expect(validateOIDCJWT(token)).rejects.toThrow('a review tool that no longer exists');
  });
});

describe('extension access tokens', () => {
  const AUDIENCE = 'urn:northcx:acceptance-extension';

  it('are refused as an app session', async () => {
    const { validateOIDCJWT } = await import('./jwt');
    const token = await sign({ client_id: 'northcx-acceptance-extension' }, AUDIENCE);

    await expect(validateOIDCJWT(token)).rejects.toThrow('a review tool that no longer exists');
  });
});
