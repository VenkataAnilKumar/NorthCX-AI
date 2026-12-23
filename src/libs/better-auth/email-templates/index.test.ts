import type * as BusinessConst from '@northcx/business-const';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getChangeEmailVerificationTemplate,
  getExistingAccountEmailTemplate,
  getMagicLinkEmailTemplate,
  getResetPasswordEmailTemplate,
  getVerificationEmailTemplate,
  getVerificationOTPEmailTemplate,
  getWorkspaceInviteEmailTemplate,
  getWorkspaceMemberRemovedEmailTemplate,
} from './index';

vi.mock('@/envs/app', () => ({ appEnv: { APP_URL: 'https://cx.example.com' } }));

const templates = [
  getExistingAccountEmailTemplate({
    emailVerified: true,
    locale: 'en-US',
    signInUrl: 'https://example.com/signin',
  }),
  getChangeEmailVerificationTemplate({
    expiresInSeconds: 3600,
    url: 'https://example.com/change-email',
  }),
  getMagicLinkEmailTemplate({
    expiresInSeconds: 600,
    url: 'https://example.com/sign-in',
  }),
  getResetPasswordEmailTemplate({ url: 'https://example.com/reset-password' }),
  getVerificationEmailTemplate({
    expiresInSeconds: 3600,
    url: 'https://example.com/verify-email',
  }),
  getVerificationOTPEmailTemplate({ expiresInSeconds: 600, otp: '123456' }),
  getWorkspaceInviteEmailTemplate({
    expiresInDays: 7,
    role: 'member',
    url: 'https://example.com/invite',
    workspaceName: 'Example Workspace',
  }),
  getWorkspaceMemberRemovedEmailTemplate({
    reason: 'removed_by_owner',
    workspaceName: 'Example Workspace',
  }),
];

describe('email templates', () => {
  it.each(templates)('mails no upstream name or link: $subject', ({ html, subject, text }) => {
    for (const part of [html, subject, text]) {
      expect(part).not.toMatch(/northcx(?:hub|chat|objects)|NorthCX AI|discord/i);
    }
  });

  // A relative address never loads in a mail client, and images are often blocked there.
  it.each(templates)('shows the icon from APP_URL with alt text: $subject', ({ html }) => {
    expect(html).toContain('<img src="https://cx.example.com/app-icons/icon-192x192.png"');
    expect(html).toContain('alt="NorthCX logo"');
  });

  it.each(templates)('uses no emoji: $subject', ({ html, subject, text }) => {
    for (const part of [html, subject, text]) expect(part).not.toMatch(/\p{Emoji_Presentation}/u);
  });

  it('puts the link on the button and in the readable fallback, escaped', () => {
    const url = 'https://example.com/verify?token=abc&callbackURL=%2F';
    const { html, text } = getVerificationEmailTemplate({ expiresInSeconds: 3600, url });
    const escaped = url.replace('&', '&amp;');

    expect(html.split(`href="${escaped}"`)).toHaveLength(3);
    expect(html).toContain(`>${escaped}</a>`);
    expect(text).toContain(url);
  });

  it('escapes names that users choose', () => {
    const name = '<img src=x onerror="alert(1)">';
    const { html } = getWorkspaceInviteEmailTemplate({
      expiresInDays: 7,
      inviterName: name,
      role: 'member',
      url: 'https://example.com/invite',
      workspaceName: name,
    });

    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });
});

describe('email templates under custom branding', () => {
  afterEach(() => {
    vi.doUnmock('@northcx/business-const');
    vi.resetModules();
  });

  // These templates never pass through i18next, so the locale brand
  // post-processor can't reach them — every brand mention has to come from the
  // slot. Render each one under a renamed brand and require no upstream name
  // anywhere in what is mailed.
  it('mail no upstream brand name in the subject, HTML or plain text', async () => {
    vi.resetModules();
    vi.doMock('@northcx/business-const', async (importOriginal) => ({
      ...(await importOriginal<typeof BusinessConst>()),
      BRANDING_NAME: 'Acme',
      COPYRIGHT_FULL: '© Acme Inc. All rights reserved.',
      ORG_NAME: 'Acme Inc',
    }));
    // Under vitest 5 a `doMock` only lands once the test file itself imports
    // something, so pull the mocked module in before the templates.
    await import('@northcx/business-const');
    const T = await import('./index');

    const rendered = [
      T.getExistingAccountEmailTemplate({
        emailVerified: false,
        locale: 'en-US',
        signInUrl: 'https://x.test',
      }),
      T.getChangeEmailVerificationTemplate({ expiresInSeconds: 3600, url: 'https://x.test' }),
      T.getMagicLinkEmailTemplate({ expiresInSeconds: 600, url: 'https://x.test' }),
      T.getResetPasswordEmailTemplate({ url: 'https://x.test' }),
      T.getVerificationEmailTemplate({ expiresInSeconds: 3600, url: 'https://x.test' }),
      T.getVerificationOTPEmailTemplate({ expiresInSeconds: 600, otp: '123456' }),
      T.getWorkspaceInviteEmailTemplate({
        expiresInDays: 7,
        role: 'member',
        url: 'https://x.test',
        workspaceName: 'WS',
      }),
      T.getWorkspaceMemberRemovedEmailTemplate({ reason: 'removed_by_owner', workspaceName: 'WS' }),
    ];

    for (const { html, subject, text } of rendered) {
      for (const part of [html, subject, text]) {
        expect(part).not.toMatch(/NorthCX|NorthCX|NorthCX AI/);
      }
      expect(html).toContain('Acme');
      expect(html).not.toContain('NorthCX');
    }
  });
});

describe('verification email for an app with its own sign-in', () => {
  it("shows the app's name and icon instead of the product brand", () => {
    const { html, subject } = getVerificationEmailTemplate({
      app: { logoUrl: 'https://cdn.example.com/app-icon.png', name: 'Example App' },
      expiresInSeconds: 3600,
      url: 'https://example.com/verify-email',
    });

    expect(subject).toBe('Verify Your Email - Example App');
    expect(html).toContain('<img src="https://cdn.example.com/app-icon.png"');
    expect(html).toContain('Thanks for creating an account with Example App.');
  });
});
