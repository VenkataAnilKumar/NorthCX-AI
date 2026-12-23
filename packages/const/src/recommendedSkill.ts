export enum RecommendedSkillType {
  Builtin = 'builtin',
  Composio = 'composio',
  NorthCX = 'northcx',
}

export interface RecommendedSkillItem {
  id: string;
  type: RecommendedSkillType;
}

export const RECOMMENDED_SKILLS: RecommendedSkillItem[] = [
  // Builtin skills
  { id: 'northcx-agent', type: RecommendedSkillType.Builtin },
  { id: 'northcx-skill-store', type: RecommendedSkillType.Builtin },
  { id: 'northcx-artifacts', type: RecommendedSkillType.Builtin },
  { id: 'northcx-user-memory', type: RecommendedSkillType.Builtin },
  { id: 'northcx-cloud-sandbox', type: RecommendedSkillType.Builtin },
  { id: 'northcx-task', type: RecommendedSkillType.Builtin },
  { id: 'northcx-agent-documents', type: RecommendedSkillType.Builtin },
  { id: 'northcx-message', type: RecommendedSkillType.Builtin },
  // Opt-in chat image/video generation: default-installed so Tools can pin them without Skill Store first.
  { id: 'northcx-image-generation', type: RecommendedSkillType.Builtin },
  { id: 'northcx-video-generation', type: RecommendedSkillType.Builtin },
  // NorthCX skills
  { id: 'notion', type: RecommendedSkillType.NorthCX },
  { id: 'posthog', type: RecommendedSkillType.NorthCX },
  { id: 'twitter', type: RecommendedSkillType.NorthCX },
  // Composio skills
  { id: 'gmail', type: RecommendedSkillType.Composio },
  { id: 'google-drive', type: RecommendedSkillType.Composio },
  { id: 'google-calendar', type: RecommendedSkillType.Composio },
  { id: 'slack', type: RecommendedSkillType.Composio },
];
