import { createStaticStyles } from '@lobehub/ui';
import { memo } from 'react';

import { useAgentStore } from '@/store/agent';
import { agentSelectors } from '@/store/agent/selectors';

import { useResolvedHomeAgentId } from './AgentSelect/useResolvedHomeAgentId';
import { HOME_PORTRAIT_INSET } from './portraitFraming';

const styles = createStaticStyles(({ css }) => ({
  /**
   * The speech layout owns image dimensions and overlap. Both sizes reveal
   * the same fraction used by the artwork studio preview, with the lower
   * body passing behind the supporting card.
   */
  image: css`
    pointer-events: none;

    position: absolute;
    inset-block-end: var(--home-portrait-overlap);
    inset-inline-end: ${HOME_PORTRAIT_INSET}px;

    width: var(--home-portrait-width);
    height: var(--home-portrait-height);

    object-fit: contain;
    object-position: bottom;
  `,
  root: css`
    position: relative;
    height: 100%;
  `,
}));

const HomePortrait = memo(() => {
  // The portrait depicts whoever home is addressing, so it follows the same
  // selection the composer sends to — not the Inbox Agent it defaults to.
  const { agentId } = useResolvedHomeAgentId();
  const useFetchAgentConfig = useAgentStore((s) => s.useFetchAgentConfig);
  // A freshly picked agent may not be in the store yet; without this the
  // portrait would silently stay on the previous one's artwork.
  useFetchAgentConfig(true, agentId ?? '');

  // Only artwork made for this agent is shown; the upstream character catalog is not used here.
  const fullBodyArtwork = useAgentStore(agentSelectors.getAgentFullBodyArtworkById(agentId ?? ''));
  if (!fullBodyArtwork) return null;

  return (
    <div className={styles.root}>
      <img aria-hidden alt="" className={styles.image} key={fullBodyArtwork} src={fullBodyArtwork} />
    </div>
  );
});

export default HomePortrait;
