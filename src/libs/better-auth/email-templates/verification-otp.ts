import { BRANDING_NAME, COPYRIGHT_FULL } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import {
  emailCode,
  emailGreeting,
  emailMutedParagraph,
  emailNote,
  emailParagraph,
  renderEmailLayout,
} from './layout';

/**
 * Email OTP verification template for mobile
 * Sent to users when they need to verify their email using OTP code
 */
export const getVerificationOTPEmailTemplate = (params: {
  expiresInSeconds: number;
  otp: string;
  userName?: string | null;
}) => {
  const { otp, userName, expiresInSeconds } = params;

  // Format expiration time in a human-readable way
  const expiresInMinutes = expiresInSeconds / 60;
  const expirationText =
    expiresInMinutes >= 1
      ? `${expiresInMinutes} minute${expiresInMinutes > 1 ? 's' : ''}`
      : `${expiresInSeconds} seconds`;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailGreeting(userName),
        emailParagraph(
          `Thanks for creating an account with ${BRANDING_NAME}. To verify your email address, please use the verification code below:`,
        ),
        emailCode(otp),
        emailNote(`This code will expire in <strong>${expirationText}</strong>.`),
        emailMutedParagraph('For security reasons, never share this code with anyone.'),
        emailMutedParagraph("If you didn't request this code, you can safely ignore this email."),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: 'Verify your email address',
      subheading: 'Enter this code in the app to complete verification.',
      title: 'Verify your email',
    }),
    subject: `Verify Your Email - ${BRANDING_NAME}`,
    text: `Your verification code is: ${otp}\n\nThis code will expire in ${expirationText}.\n\nIf you didn't request this code, you can safely ignore this email.\n\n${getEmailSupportText()}`,
  };
};
