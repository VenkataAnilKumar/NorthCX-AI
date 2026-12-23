import { BRANDING_EMAIL } from '@lobechat/business-const';

export const EMAIL_SUPPORT_REPLY_TO = BRANDING_EMAIL.replyTo;

/** The support line at the foot of an email; empty until this deployment has a support address. */
export const getEmailSupportHtml = () =>
  BRANDING_EMAIL.support
    ? `<a href="mailto:${BRANDING_EMAIL.support}" style="color: #6b7280; text-decoration: underline;">Contact support</a>`
    : '';

export const getEmailSupportText = () =>
  BRANDING_EMAIL.support ? `Contact support: ${BRANDING_EMAIL.support}` : '';
