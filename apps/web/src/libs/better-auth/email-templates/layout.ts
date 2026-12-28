import { getEmailSupportHtml } from '@/libs/email/support';

import { type EmailBrand, getEmailBrandMarkHtml } from './brand';
import { escapeEmailHtml } from './escape';

const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** Mail clients resolve no CSS variables, so the brand colours are written out here once. */
const COLORS = {
  body: '#ffffff',
  border: '#dbe5e4',
  muted: '#4d6265',
  note: '#eef5f4',
  page: '#f1f5f4',
  petrol: '#12474c',
  text: '#13272a',
};

export const emailParagraph = (html: string) =>
  `<p style="margin: 0 0 16px 0; color: ${COLORS.text}; font-size: 16px; line-height: 1.6;">${html}</p>`;

export const emailMutedParagraph = (html: string) =>
  `<p style="margin: 0 0 16px 0; color: ${COLORS.muted}; font-size: 14px; line-height: 1.6;">${html}</p>`;

export const emailGreeting = (userName?: string | null) =>
  userName ? emailParagraph(`Hi <strong>${escapeEmailHtml(userName)}</strong>,`) : '';

/** A tinted box for the fact the reader must not miss, such as when a link expires. */
export const emailNote = (html: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 16px 0;">
  <tr>
    <td style="background-color: ${COLORS.note}; border-radius: 8px; padding: 12px 16px; color: ${COLORS.text}; font-family: ${FONT_FAMILY}; font-size: 14px; line-height: 1.5;">${html}</td>
  </tr>
</table>`;

export const emailButton = ({ label, url }: { label: string; url: string }) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 8px 0 24px 0;">
  <tr>
    <td bgcolor="${COLORS.petrol}" style="background-color: ${COLORS.petrol}; border-radius: 8px;">
      <a href="${escapeEmailHtml(url)}" target="_blank" style="display: inline-block; padding: 13px 28px; border-radius: 8px; color: #ffffff; font-family: ${FONT_FAMILY}; font-size: 16px; font-weight: 600; line-height: 1.25; text-decoration: none;">${label}</a>
    </td>
  </tr>
</table>`;

export const emailCode = (code: string) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 8px 0 24px 0;">
  <tr>
    <td style="background-color: ${COLORS.note}; border: 1px solid ${COLORS.border}; border-radius: 8px; padding: 16px 20px 16px 28px; color: ${COLORS.text}; font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; line-height: 1.2;">${escapeEmailHtml(code)}</td>
  </tr>
</table>`;

/** The full address under the button, for mail clients where the button does not work. */
export const emailFallbackLink = ({
  label = 'Button not working? Copy and paste this link into your browser:',
  url,
}: {
  label?: string;
  url: string;
}) => `
<div style="border-top: 1px solid ${COLORS.border}; margin-top: 24px; padding-top: 20px;">
  <p style="margin: 0 0 6px 0; color: ${COLORS.muted}; font-size: 13px; line-height: 1.5;">${label}</p>
  <a href="${escapeEmailHtml(url)}" style="color: ${COLORS.petrol}; font-size: 13px; line-height: 1.5; text-decoration: underline; word-break: break-all;">${escapeEmailHtml(url)}</a>
</div>`;

/**
 * The frame every NorthCX email shares: a petrol header with the mark and name, a white body,
 * and a footer. It is built from tables with inline styles, which mail clients render alike.
 * `heading`, `content` and `footer` are HTML: escape user input with `escapeEmailHtml` first.
 */
export const renderEmailLayout = (params: {
  brand: EmailBrand;
  content: string;
  footer: string;
  heading: string;
  lang?: string;
  subheading?: string;
  title: string;
}) => {
  const { brand, content, footer, heading, lang = 'en', subheading, title } = params;
  const support = getEmailSupportHtml();

  return `
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>${escapeEmailHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.page}; color: ${COLORS.text}; font-family: ${FONT_FAMILY};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: ${COLORS.page};">
    <tr>
      <td align="center" style="padding: 32px 16px; font-family: ${FONT_FAMILY};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; border-collapse: separate; text-align: left;">
          <tr>
            <td bgcolor="${COLORS.petrol}" style="background-color: ${COLORS.petrol}; border-radius: 12px 12px 0 0; padding: 20px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding-right: 12px;">${getEmailBrandMarkHtml(brand)}</td>
                  <td style="color: #ffffff; font-family: ${FONT_FAMILY}; font-size: 20px; font-weight: 700; line-height: 1.2;">${escapeEmailHtml(brand.name)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color: ${COLORS.body}; border: 1px solid ${COLORS.border}; border-top: 0; border-radius: 0 0 12px 12px; padding: 32px; font-family: ${FONT_FAMILY};">
              <h1 style="margin: 0 0 ${subheading ? 8 : 16}px 0; color: ${COLORS.text}; font-size: 24px; font-weight: 700; line-height: 1.3;">${heading}</h1>
              ${subheading ? `<p style="margin: 0 0 24px 0; color: ${COLORS.muted}; font-size: 16px; line-height: 1.5;">${subheading}</p>` : ''}
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 32px 0 32px; color: ${COLORS.muted}; font-family: ${FONT_FAMILY}; font-size: 13px; line-height: 1.6;">
              ${support ? `<p style="margin: 0 0 4px 0;">${support}</p>` : ''}
              <p style="margin: 0;">${footer}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
};
