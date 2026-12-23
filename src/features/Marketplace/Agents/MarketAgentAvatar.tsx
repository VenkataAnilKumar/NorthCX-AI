import { memo } from 'react';

import AgentAvatar from '@/components/AgentAvatar';

import IconTile from './IconTile';

/**
 * A Marketplace Agent's picture on the Surface tile: its image or emoji, else the generated
 * tile (picked as `agent-avatar:<shape>:<color>`, or seeded by its identifier).
 */
const MarketAgentAvatar = memo<{
  avatar?: string;
  identifier: string;
  size: number;
  title: string;
}>(({ avatar, identifier, size, title }) => (
  <IconTile size={size}>
    <AgentAvatar
      agentId={identifier}
      avatar={avatar}
      background={'transparent'}
      name={title}
      shape={'square'}
      size={Math.round(size * 0.78)}
    />
  </IconTile>
));

MarketAgentAvatar.displayName = 'MarketplaceAgentAvatar';

export default MarketAgentAvatar;
