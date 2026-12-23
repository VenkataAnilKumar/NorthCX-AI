import { BRANDING_NAME, COPYRIGHT_FULL } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import {
  emailButton,
  emailFallbackLink,
  emailMutedParagraph,
  emailNote,
  renderEmailLayout,
} from './layout';

/**
 * Magic link sign-in email template
 * Sent when user requests passwordless login
 */
export const getMagicLinkEmailTemplate = (params: { expiresInSeconds: number; url: string }) => {
  const { url, expiresInSeconds } = params;

  const expiresInMinutes = Math.round(expiresInSeconds / 60);
  const expirationText =
    expiresInMinutes >= 1
      ? `${expiresInMinutes} minute${expiresInMinutes > 1 ? 's' : ''}`
      : `${expiresInSeconds} seconds`;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailButton({ label: 'Sign in', url }),
        emailNote(`This link will expire in <strong>${expirationText}</strong>.`),
        emailMutedParagraph("If you didn't request this email, you can safely ignore it."),
        emailFallbackLink({ url }),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: `Sign in to ${BRANDING_NAME}`,
      subheading: 'Click the button below to sign in to your account.',
      title: `Sign in to ${BRANDING_NAME}`,
    }),
    subject: `Your ${BRANDING_NAME} sign-in link`,
    text: `Use this link to sign in: ${url}\n\nThis link expires in ${expirationText}.\n\n${getEmailSupportText()}`,
  };
};
