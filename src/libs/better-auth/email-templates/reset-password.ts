import { BRANDING_NAME, COPYRIGHT_FULL } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import {
  emailButton,
  emailFallbackLink,
  emailNote,
  emailParagraph,
  renderEmailLayout,
} from './layout';

/**
 * Password reset email template
 * Sent to users when they request a password reset
 */
export const getResetPasswordEmailTemplate = (params: { url: string }) => {
  const { url } = params;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailParagraph(
          `You recently requested to reset your password for your ${BRANDING_NAME} account. Click the button below to proceed.`,
        ),
        emailButton({ label: 'Reset password', url }),
        emailNote(
          'If you did not request a password reset, you can safely ignore this email. Your password will not change.',
        ),
        emailFallbackLink({ url }),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: 'Reset your password',
      title: 'Reset your password',
    }),
    subject: `Reset Your Password - ${BRANDING_NAME}`,
    text: `Reset your password by clicking this link: ${url}\n\nIf you did not request a password reset, you can safely ignore this email. Your password will not change.\n\n${getEmailSupportText()}`,
  };
};
