import { BRANDING_NAME, COPYRIGHT_FULL } from '@northcx/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import {
  emailButton,
  emailFallbackLink,
  emailMutedParagraph,
  emailNote,
  emailParagraph,
  renderEmailLayout,
} from './layout';

const copy = {
  button: 'Sign in',
  fallback: 'Trouble clicking the button? Copy and paste the URL below:',
  ignore:
    'If you did not try to sign up, you can ignore this email. Nothing about your account has changed.',
  intro: `Someone just tried to sign up for ${BRANDING_NAME} with this email, but it already has an account. Please sign in instead.`,
  resetPassword:
    'Forgot your password? Enter this email on the sign-in page and choose "Forgot password" to reset it. If you signed up with Google, GitHub or another provider, you can keep signing in that way.',
  subject: `This Email Is Already Registered - ${BRANDING_NAME}`,
  subtitle: 'You already have an account, no need to sign up again.',
  title: 'This email is already registered',
  unverified:
    'This email has not been verified yet. Signing in sends a new verification email; if it does not arrive, choose "Resend" on the verification page.',
};

/**
 * Sent when someone signs up with an email that already has an account. The sign-up page
 * itself shows the usual "verification email sent" screen so it never reveals whether an
 * email is registered; this email is how the real owner learns they should sign in instead.
 */
export const getExistingAccountEmailTemplate = (params: {
  /** Whether the existing account has verified its email. */
  emailVerified: boolean;
  /** Sign-in page URL, prefilled with the email. */
  signInUrl: string;
}) => {
  const { emailVerified, signInUrl } = params;
  const unverified = emailVerified ? '' : copy.unverified;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailParagraph(copy.intro),
        emailButton({ label: copy.button, url: signInUrl }),
        emailMutedParagraph(copy.resetPassword),
        unverified && emailMutedParagraph(unverified),
        emailNote(copy.ignore),
        emailFallbackLink({ label: copy.fallback, url: signInUrl }),
      ].join(''),
      footer: COPYRIGHT_FULL,
      heading: copy.title,
      lang: 'en',
      subheading: copy.subtitle,
      title: copy.title,
    }),
    subject: copy.subject,
    text: [
      copy.intro,
      `${copy.button}: ${signInUrl}`,
      copy.resetPassword,
      unverified,
      copy.ignore,
      getEmailSupportText(),
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
};
