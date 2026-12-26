import type { BuiltinToolManifest } from '@northcx/types';

import { systemPrompt } from './systemRole';
import { SkillStoreApiName, SkillStoreIdentifier } from './types';

export const SkillStoreManifest: BuiltinToolManifest = {
  api: [
    {
      description:
        'Import/install a skill from a URL. Supports SKILL.md URLs, GitHub repository URLs, and ZIP package URLs. Requires user confirmation before installation.',
      humanIntervention: 'required',
      name: SkillStoreApiName.importSkill,
      parameters: {
        properties: {
          type: {
            description:
              'The type of the URL: "url" for SKILL.md or GitHub links, "zip" for ZIP package URLs.',
            enum: ['url', 'zip'],
            type: 'string',
          },
          url: {
            description: 'The URL of the skill resource to import.',
            type: 'string',
          },
        },
        required: ['url', 'type'],
        type: 'object',
      },
    },
  ],
  identifier: SkillStoreIdentifier,
  meta: {
    avatar: '🏪',
    // Before activation this one line is the ONLY thing the model sees about this tool
    // — its systemRole is not injected yet — so it has to carry the routing rules, not
    // just a keyword list. Keep it in sync with <skill_store_discovery> in
    // builtin-tool-activator/src/systemRole.ts.
    description:
      'Install agent skills from a link. MUST USE this tool when the user asks to install or use a skill given by a URL: a SKILL.md, a GitHub repository or folder, or a ZIP. Use importSkill to install it. Do not read such a page to look up install steps.',
    title: 'Skill Store',
  },
  systemRole: systemPrompt,
  type: 'builtin',
};
