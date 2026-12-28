import type { DropdownItem } from '@lobehub/ui';
import { ExternalLinkIcon, LinkIcon, XIcon } from 'lucide-react';

export type PullRequestMenuKey =
  | 'workingPanel.overview.pr.dismiss'
  | 'workingPanel.pr.menu.copyLink'
  | 'workingPanel.pr.menu.openOnGithub';

export type PullRequestMenuTranslate = (
  key: PullRequestMenuKey,
  options?: Record<string, unknown>,
) => string;

export interface PullRequestMenuParams {
  onCopyLink: () => void;
  /** Remove the PR from this topic; absent where the row cannot be removed. */
  onDismiss?: () => void;
  onOpenOnGithub: () => void;
  t: PullRequestMenuTranslate;
}

/** The PR row's "⋯" menu: open, copy, remove. */
export const buildPullRequestMenuItems = ({
  onCopyLink,
  onDismiss,
  onOpenOnGithub,
  t,
}: PullRequestMenuParams): DropdownItem[] => {
  return [
    {
      icon: ExternalLinkIcon,
      key: 'openOnGithub',
      label: t('workingPanel.pr.menu.openOnGithub'),
      onClick: onOpenOnGithub,
    },
    {
      icon: LinkIcon,
      key: 'copyLink',
      label: t('workingPanel.pr.menu.copyLink'),
      onClick: onCopyLink,
    },
    ...(onDismiss
      ? [
          { type: 'divider' as const },
          {
            danger: true,
            icon: XIcon,
            key: 'dismiss',
            label: t('workingPanel.overview.pr.dismiss'),
            onClick: onDismiss,
          },
        ]
      : []),
  ];
};
