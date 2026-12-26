export enum RecommendedSkillType {
  Builtin = 'builtin',
  Composio = 'composio',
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
  // Composio skills
  { id: 'notion', type: RecommendedSkillType.Composio },
  { id: 'twitter', type: RecommendedSkillType.Composio },
  { id: 'gmail', type: RecommendedSkillType.Composio },
  { id: 'google-drive', type: RecommendedSkillType.Composio },
  { id: 'google-calendar', type: RecommendedSkillType.Composio },
  { id: 'slack', type: RecommendedSkillType.Composio },
];
