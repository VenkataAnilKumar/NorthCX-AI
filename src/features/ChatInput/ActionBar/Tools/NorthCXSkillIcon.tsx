import { cssVar, Icon } from '@lobehub/ui';
import { type NorthCXSkillProviderType } from '@northcx/const';
import { memo } from 'react';

export const SKILL_ICON_SIZE = 20;

/**
 * NorthCX Skill Provider icon component
 */
const NorthCXSkillIcon = memo<Pick<NorthCXSkillProviderType, 'icon' | 'label'> & { size: number }>(
  ({ icon, label, size = SKILL_ICON_SIZE }) => {
    if (typeof icon === 'string') {
      return (
        <img
          alt={label}
          src={icon}
          style={{ maxHeight: size, maxWidth: size, objectFit: 'contain' }}
        />
      );
    }

    return <Icon fill={cssVar.colorText} icon={icon} size={size} />;
  },
);

NorthCXSkillIcon.displayName = 'NorthCXSkillIcon';

export default NorthCXSkillIcon;
