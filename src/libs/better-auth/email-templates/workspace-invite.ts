import { BRANDING_NAME } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import { escapeEmailHtml } from './escape';
import {
  emailButton,
  emailFallbackLink,
  emailMutedParagraph,
  emailNote,
  emailParagraph,
  renderEmailLayout,
} from './layout';

/**
 * Workspace invitation email template
 * Sent when a workspace owner invites someone (by email) to join their workspace.
 */
export const getWorkspaceInviteEmailTemplate = (params: {
  expiresInDays: number;
  inviterEmail?: string | null;
  inviterName?: string | null;
  role: string;
  url: string;
  workspaceName: string;
}) => {
  const { url, workspaceName, inviterName, inviterEmail, role, expiresInDays } = params;

  const inviterLabel = inviterName || inviterEmail || 'A teammate';
  const inviterByline =
    inviterEmail && inviterName ? `${inviterName} (${inviterEmail})` : inviterLabel;
  const subject = `${inviterLabel} invited you to join ${workspaceName} on ${BRANDING_NAME}`;
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
  const expirationText = `${expiresInDays} day${expiresInDays > 1 ? 's' : ''}`;
  const workspaceHtml = `<strong>${escapeEmailHtml(workspaceName)}</strong>`;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailParagraph(
          `<strong>${escapeEmailHtml(inviterByline)}</strong> has invited you to collaborate inside the ${workspaceHtml} workspace on ${BRANDING_NAME}.`,
        ),
        emailButton({ label: 'Join the team', url }),
        emailNote(`This invitation will expire in <strong>${expirationText}</strong>.`),
        emailMutedParagraph(
          `If you don't have a ${BRANDING_NAME} account yet, you'll be guided through a quick signup before joining the workspace.`,
        ),
        emailFallbackLink({ url }),
      ].join(''),
      footer: "If you weren't expecting this invitation, you can safely ignore this email.",
      heading: `Join ${workspaceHtml} on ${BRANDING_NAME}`,
      subheading: `You've been invited as a <strong>${escapeEmailHtml(roleLabel)}</strong>.`,
      title: subject,
    }),
    subject,
    text: `${inviterByline} has invited you to join the "${workspaceName}" workspace on ${BRANDING_NAME} as ${roleLabel}.\n\nAccept the invitation: ${url}\n\nThis invitation will expire in ${expirationText}.\n\nIf you weren't expecting this invitation, you can safely ignore this email.\n\n${getEmailSupportText()}`,
  };
};
