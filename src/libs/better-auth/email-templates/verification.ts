import { COPYRIGHT_FULL } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { type EmailBrand, getProductEmailBrand } from './brand';
import { escapeEmailHtml } from './escape';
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
 * Email verification template
 * Sent to users when they sign up to verify their email address
 */
export const getVerificationEmailTemplate = (params: {
  /**
   * The app whose sign-up sent this email, when it is not the product itself: its name and
   * icon replace the product's.
   */
  app?: EmailBrand;
  expiresInSeconds: number;
  url: string;
  userName?: string | null;
}) => {
  const { app, url, userName, expiresInSeconds } = params;
  const brand = app ?? getProductEmailBrand();

  // Format expiration time in a human-readable way
  const expiresInHours = expiresInSeconds / 3600;
  const expirationText =
    expiresInHours >= 1
      ? `${expiresInHours} hour${expiresInHours > 1 ? 's' : ''}`
      : `${expiresInSeconds / 60} minutes`;

  return {
    html: renderEmailLayout({
      brand,
      content: [
        emailGreeting(userName),
        emailParagraph(
          `Thanks for creating an account with ${escapeEmailHtml(brand.name)}. To access your account, please verify your email address by clicking the button below.`,
        ),
        emailButton({ label: 'Verify email address', url }),
        emailNote(`This link will expire in <strong>${expirationText}</strong>.`),
        emailMutedParagraph("If you didn't create an account, you can safely ignore this email."),
        emailFallbackLink({ url }),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: 'Verify your email address',
      subheading: "Let's get you signed in.",
      title: 'Verify your email',
    }),
    subject: `Verify Your Email - ${brand.name}`,
    text: `Please verify your email by clicking this link: ${url}\n\nThis link will expire in ${expirationText}.\n\n${getEmailSupportText()}`,
  };
};
