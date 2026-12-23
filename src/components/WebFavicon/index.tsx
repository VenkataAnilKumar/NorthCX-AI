import { Globe } from 'lucide-react';

import { ICON_SIZE } from '@/const/iconSize';

/**
 * Marks a website. A plain globe: asking an icon service for the site's own icon would tell that
 * service which sites a conversation mentions.
 */
const WebFavicon = ({ size = ICON_SIZE.sm }: { size?: number }) => (
  <Globe aria-hidden size={size} style={{ flexShrink: 0 }} />
);

export default WebFavicon;
