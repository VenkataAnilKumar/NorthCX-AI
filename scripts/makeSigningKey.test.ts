import { execFileSync } from 'node:child_process';
import path from 'node:path';

import dotenv from 'dotenv';
import { importJWK, jwtVerify, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';

describe('makeSigningKey', () => {
  it('prints a line .env can hold, with a key that signs and checks', async () => {
    const line = execFileSync('node', [path.join(__dirname, 'makeSigningKey.mjs')], {
      encoding: 'utf8',
    });
    const { JWKS_KEY } = dotenv.parse(line);
    const [key] = JSON.parse(JWKS_KEY).keys;
    const token = await new SignJWT({ purpose: 'test' })
      .setProtectedHeader({ alg: 'RS256' })
      .sign(await importJWK(key, 'RS256'));
    const { alg, e, kty, n } = key;

    const { payload } = await jwtVerify(token, await importJWK({ alg, e, kty, n }, 'RS256'));

    expect(payload.purpose).toBe('test');
  });
});
