import { ActionIcon, copyToClipboard, DropdownMenu, toast } from '@lobehub/ui';
import { EllipsisIcon } from 'lucide-react';
import { type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';

import type { TopicPullRequestView } from '@/features/TopicPullRequests/pullRequestView';
import { openTrustedExternalUrl } from '@/utils/openTrustedExternalUrl';

import { buildPullRequestMenuItems, type PullRequestMenuTranslate } from './pullRequestMenuItems';

// The menu sits inside a clickable row, and React bubbles portal events
// through the component tree: without this, picking an item opens the PR too.
const stopRowClick = (event: MouseEvent) => event.stopPropagation();

interface PullRequestRowMenuProps {
  /** Remove the PR from this topic; the caller reports the outcome. */
  onDismiss?: () => void;
  view: TopicPullRequestView;
}

/** The "⋯" menu at the end of a topic's PR row. */
const PullRequestRowMenu = ({ onDismiss, view }: PullRequestRowMenuProps) => {
  const { t } = useTranslation('chat');
  const items = buildPullRequestMenuItems({
    onCopyLink: async () => {
      await copyToClipboard(view.url);
      toast.success(t('workingPanel.pr.menu.copied'));
    },
    onDismiss,
    onOpenOnGithub: () => openTrustedExternalUrl(view.url),
    t: t as unknown as PullRequestMenuTranslate,
  });

  return (
    <DropdownMenu items={items} placement={'bottomRight'} popupProps={{ onClick: stopRowClick }}>
      <ActionIcon
        aria-label={t('workingPanel.overview.pr.menu')}
        icon={EllipsisIcon}
        size={'small'}
        title={t('workingPanel.overview.pr.menu')}
        onClick={stopRowClick}
      />
    </DropdownMenu>
  );
};

export default PullRequestRowMenu;
