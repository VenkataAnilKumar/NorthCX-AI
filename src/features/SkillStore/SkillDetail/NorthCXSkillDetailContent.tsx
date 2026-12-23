'use client';

import { NorthCXDetailProvider } from './NorthCXDetailProvider';
import SkillDetailInner from './SkillDetailInner';

export interface NorthCXSkillDetailContentProps {
  identifier: string;
}

export const NorthCXSkillDetailContent = ({ identifier }: NorthCXSkillDetailContentProps) => {
  return (
    <NorthCXDetailProvider identifier={identifier}>
      <SkillDetailInner type="northcx" />
    </NorthCXDetailProvider>
  );
};
