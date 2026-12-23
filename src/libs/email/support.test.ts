import { describe, expect, it, vi } from 'vitest';

const branding = vi.hoisted(() => ({ email: { replyTo: undefined, support: '' } }));
vi.mock('@lobechat/business-const', () => ({ BRANDING_EMAIL: branding.email }));

const { getEmailSupportHtml, getEmailSupportText } = await import('./support');

describe('email support helpers', () => {
  it('adds nothing when the deployment has no support address', () => {
    branding.email.support = '';
    expect(getEmailSupportHtml()).toBe('');
    expect(getEmailSupportText()).toBe('');
  });

  it('links the deployment support address and never the upstream Discord', () => {
    branding.email.support = 'help@example.com';
    expect(getEmailSupportHtml()).toContain('href="mailto:help@example.com"');
    expect(getEmailSupportText()).toBe('Contact support: help@example.com');
    expect(getEmailSupportHtml()).not.toContain('discord');
  });
});
