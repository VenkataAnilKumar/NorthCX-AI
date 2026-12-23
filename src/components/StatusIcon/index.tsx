import { Icon } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { LucideIcon } from 'lucide-react';

const styles = stylex.create({
  root: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '22%',
    color: cssVar.colorPrimary,
    backgroundColor: cssVar.colorPrimaryBg,
  },
});

/** The picture of a full-page status such as "not found": a line icon on a flat tile. */
const StatusIcon = ({ icon, size }: { icon: LucideIcon; size: number }) => {
  const root = stylex.props(styles.root);

  return (
    <span
      aria-hidden
      className={root.className}
      style={{ ...root.style, height: size, width: size }}
    >
      <Icon icon={icon} size={{ size: Math.round(size / 2), strokeWidth: 1.75 }} />
    </span>
  );
};

export default StatusIcon;
