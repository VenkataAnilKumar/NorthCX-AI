import { afterEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ OIDC_ISSUER_ORIGIN: undefined as string | undefined }));

vi.mock('@/envs/app', () => ({ appEnv: { APP_URL: 'https://app.example.com' } }));
vi.mock('@/envs/auth', () => ({ authEnv: auth }));

const { GRANT_ISSUER_KEY, grantIssuerOf, issuerForContext, withGrantIssuer } =
  await import('./grantIssuer');

afterEach(() => {
  auth.OIDC_ISSUER_ORIGIN = undefined;
});

describe('grant issuer', () => {
  it('treats a grant stored before issuers were recorded as the old issuer', () => {
    auth.OIDC_ISSUER_ORIGIN = 'https://example.com';

    expect(grantIssuerOf({ accountId: 'u' })).toBe('https://app.example.com/oidc');
    expect(grantIssuerOf({ [GRANT_ISSUER_KEY]: 'https://example.com/oidc' })).toBe(
      'https://example.com/oidc',
    );
  });

  it('records the current issuer on a new grant', () => {
    expect(withGrantIssuer({ accountId: 'u' }, undefined)).toEqual({
      accountId: 'u',
      [GRANT_ISSUER_KEY]: 'https://app.example.com/oidc',
    });

    auth.OIDC_ISSUER_ORIGIN = 'https://example.com';
    expect(withGrantIssuer({ accountId: 'u' }, undefined)[GRANT_ISSUER_KEY]).toBe(
      'https://example.com/oidc',
    );
  });

  it('keeps the issuer of the grant an update replaces', () => {
    auth.OIDC_ISSUER_ORIGIN = 'https://example.com';

    // A pre-move grant re-saved (e.g. reused by a new authorization) stays on the old issuer.
    expect(withGrantIssuer({ accountId: 'u' }, { accountId: 'u' })[GRANT_ISSUER_KEY]).toBe(
      'https://app.example.com/oidc',
    );
    expect(
      withGrantIssuer(
        { accountId: 'u', [GRANT_ISSUER_KEY]: 'https://example.com/oidc' },
        { [GRANT_ISSUER_KEY]: 'https://elsewhere.example/oidc' },
      )[GRANT_ISSUER_KEY],
    ).toBe('https://elsewhere.example/oidc');
  });

  it('answers with the issuer of the grant the request is serving, else the default', () => {
    const fallback = 'https://example.com/oidc';

    expect(issuerForContext(undefined, fallback)).toBe(fallback);
    expect(issuerForContext({ oidc: { entities: {} } }, fallback)).toBe(fallback);
    // A grant loaded without going through the adapter (none recorded) gets the default.
    expect(issuerForContext({ oidc: { entities: { Grant: { jti: 'g1' } } } }, fallback)).toBe(
      fallback,
    );
  });
});
