import { BRANDING_NAME, COPYRIGHT_FULL } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import {
  emailButton,
  emailFallbackLink,
  emailGreeting,
  emailMutedParagraph,
  emailNote,
  emailParagraph,
  renderEmailLayout,
} from './layout';

/**
 * Change email verification template
 * Sent to users when they request to change their email address
 */
export const getChangeEmailVerificationTemplate = (params: {
  expiresInSeconds: number;
  url: string;
  userName?: string | null;
}) => {
  const { url, userName, expiresInSeconds } = params;

  // Format expiration time in a human-readable way
  const expiresInHours = expiresInSeconds / 3600;
  const expirationText =
    expiresInHours >= 1
      ? `${expiresInHours} hour${expiresInHours > 1 ? 's' : ''}`
      : `${expiresInSeconds / 60} minutes`;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailGreeting(userName),
        emailParagraph(
          `We received a request to change your ${BRANDING_NAME} account email to this address. Please confirm by clicking the button below.`,
        ),
        emailButton({ label: 'Confirm new email', url }),
        emailNote(`This link will expire in <strong>${expirationText}</strong>.`),
        emailMutedParagraph(
          "If you didn't request this change, you can safely ignore this email. Your current email will remain unchanged.",
        ),
        emailFallbackLink({ url }),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: 'Confirm your new email address',
      subheading: 'You requested to change your email.',
      title: 'Confirm your new email',
    }),
    subject: `Confirm Your New Email - ${BRANDING_NAME}`,
    text: `You requested to change your ${BRANDING_NAME} account email. Please confirm by clicking this link: ${url}\n\nThis link will expire in ${expirationText}.\n\nIf you didn't request this change, you can safely ignore this email.\n\n${getEmailSupportText()}`,
  };
};
