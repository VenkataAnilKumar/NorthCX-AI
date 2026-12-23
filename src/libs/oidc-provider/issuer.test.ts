import { afterEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ OIDC_ISSUER_ORIGIN: undefined as string | undefined }));

vi.mock('@/envs/app', () => ({ appEnv: { APP_URL: 'https://app.example.com/some/path' } }));
vi.mock('@/envs/auth', () => ({ authEnv: auth }));

const { oidcIssuerOrigin, oidcIssuerUrl } = await import('./issuer');

afterEach(() => {
  auth.OIDC_ISSUER_ORIGIN = undefined;
});

describe('OIDC issuer', () => {
  it("defaults to APP_URL's origin", () => {
    expect(oidcIssuerOrigin()).toBe('https://app.example.com');
    expect(oidcIssuerUrl()).toBe('https://app.example.com/oidc');
  });

  it('follows OIDC_ISSUER_ORIGIN, keeping only its origin', () => {
    auth.OIDC_ISSUER_ORIGIN = 'https://example.com/';
    expect(oidcIssuerOrigin()).toBe('https://example.com');
    expect(oidcIssuerUrl()).toBe('https://example.com/oidc');
  });
});
