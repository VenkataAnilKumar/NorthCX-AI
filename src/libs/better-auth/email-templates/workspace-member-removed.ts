import { BRANDING_NAME } from '@lobechat/business-const';

import { getEmailSupportText } from '@/libs/email/support';

import { getProductEmailBrand } from './brand';
import { escapeEmailHtml } from './escape';
import { emailMutedParagraph, emailNote, emailParagraph, renderEmailLayout } from './layout';

export const getWorkspaceMemberRemovedEmailTemplate = (params: {
  reason: 'downgrade' | 'removed_by_owner';
  workspaceName: string;
}) => {
  const { workspaceName, reason } = params;

  const isDowngrade = reason === 'downgrade';
  const subject = `You have been removed from ${workspaceName} on ${BRANDING_NAME}`;
  const workspaceHtml = `<strong>${escapeEmailHtml(workspaceName)}</strong>`;

  const body = isDowngrade
    ? `The workspace ${workspaceHtml} has been downgraded, and all team members have been removed as a result. Your personal data and workspaces are not affected.`
    : `The owner of ${workspaceHtml} has removed you from the workspace. Your personal data and workspaces are not affected.`;

  return {
    html: renderEmailLayout({
      brand: getProductEmailBrand(),
      content: [
        emailParagraph(body),
        emailNote('If you believe this was a mistake, please contact the workspace owner.'),
        emailMutedParagraph(
          `You can continue using ${BRANDING_NAME} with your personal workspace.`,
        ),
      ].join(''),
      footer: `This is an automated message from ${BRANDING_NAME}.`,
      heading: `Removed from ${workspaceHtml}`,
      title: subject,
    }),
    subject,
    text: isDowngrade
      ? `The workspace "${workspaceName}" has been downgraded, and all team members have been removed as a result. Your personal data and workspaces are not affected. If you believe this was a mistake, please contact the workspace owner.\n\n${getEmailSupportText()}`
      : `The owner of "${workspaceName}" has removed you from the workspace. Your personal data and workspaces are not affected. If you believe this was a mistake, please contact the workspace owner.\n\n${getEmailSupportText()}`,
  };
};
