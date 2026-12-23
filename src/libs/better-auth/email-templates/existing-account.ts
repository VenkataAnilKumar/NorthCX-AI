import { BRANDING_NAME, COPYRIGHT_FULL } from '@lobechat/business-const';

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

export type ExistingAccountEmailLocale = 'en-US' | 'zh-CN';

const getCopy = (locale: ExistingAccountEmailLocale) => {
  if (locale === 'zh-CN') {
    return {
      button: '前往登录',
      fallback: '按钮无法点击？复制下面的链接到浏览器打开：',
      ignore: '如果这次注册不是你本人操作，可以忽略这封邮件，你的账号不会有任何变化。',
      intro: `有人刚刚尝试用这个邮箱注册 ${BRANDING_NAME}，但这个邮箱已经注册过账号了，请直接登录。`,
      resetPassword:
        '忘记密码？在登录页输入这个邮箱，点击「忘记密码」即可重置。之前用 Google、GitHub 等方式登录的，也可以继续用原来的方式登录。',
      subject: `这个邮箱已注册 ${BRANDING_NAME}`,
      subtitle: '你已经有账号了，无需重新注册。',
      title: '这个邮箱已注册',
      unverified:
        '这个邮箱还没有完成验证。登录时我们会发送新的验证邮件；如果没收到，可以在验证页点击「重新发送」。',
    };
  }

  return {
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
};

/**
 * Sent when someone signs up with an email that already has an account. The sign-up page
 * itself shows the usual "verification email sent" screen so it never reveals whether an
 * email is registered; this email is how the real owner learns they should sign in instead.
 */
export const getExistingAccountEmailTemplate = (params: {
  /** Whether the existing account has verified its email. */
  emailVerified: boolean;
  locale: ExistingAccountEmailLocale;
  /** Sign-in page URL, prefilled with the email. */
  signInUrl: string;
}) => {
  const { emailVerified, locale, signInUrl } = params;
  const copy = getCopy(locale);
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
      lang: locale === 'zh-CN' ? 'zh-CN' : 'en',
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
