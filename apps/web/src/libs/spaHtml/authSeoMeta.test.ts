import { describe, expect, it } from 'vitest';

import { buildAuthSeoEntry, buildSeoMeta } from './authSeoMeta';

describe('buildAuthSeoEntry', () => {
  it('maps /signin to signin metadata', async () => {
    const entry = await buildAuthSeoEntry('/signin');

    expect(entry.canonicalPath).toBe('/signin');
    expect(entry.title).toBe('Sign in');
    expect(entry.description).toContain('account');
  });

  it('maps /signup to signup metadata', async () => {
    const entry = await buildAuthSeoEntry('/signup');

    expect(entry.canonicalPath).toBe('/signup');
    expect(entry.title).toBe('Create account');
    expect(entry.description).toBe('Start working with your assistants');
  });

  it('strips a trailing slash before matching', async () => {
    const entry = await buildAuthSeoEntry('/signin/');

    expect(entry.canonicalPath).toBe('/signin');
    expect(entry.title).toBe('Sign in');
  });

  it('falls back to branding for unmapped paths', async () => {
    const entry = await buildAuthSeoEntry('/oauth/consent');

    expect(entry.canonicalPath).toBeUndefined();
    expect(entry.title).toBeTruthy();
    expect(entry.description).toBeTruthy();
  });
});

describe('buildSeoMeta', () => {
  it('generates title and description for mapped paths', async () => {
    const meta = await buildSeoMeta('/signin');

    expect(meta).toContain('<title>Sign in</title>');
    expect(meta).toContain('<meta name="description" content="');
    expect(meta).not.toContain('og:');
    expect(meta).not.toContain('twitter:');
  });

  it('falls back to branding for unmapped paths', async () => {
    const meta = await buildSeoMeta('/verify-email');

    expect(meta).toContain('<title>');
    expect(meta).not.toContain('og:');
    expect(meta).not.toContain('twitter:');
  });
});
