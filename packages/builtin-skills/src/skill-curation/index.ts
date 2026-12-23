import type { BuiltinSkill } from '@northcx/types';

import { systemPrompt } from './content';
import { SkillCurationIdentifier, SkillCurationManifest } from './manifest';

export { SkillCurationIdentifier };

export const SkillCurationSkill: BuiltinSkill = {
  ...SkillCurationManifest,
  content: systemPrompt,
};
