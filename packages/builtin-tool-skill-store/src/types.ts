export const SkillStoreIdentifier = 'northcx-skill-store';

export const SkillStoreApiName = {
  importSkill: 'importSkill',
};

export interface ImportSkillParams {
  type: 'url' | 'zip';
  url: string;
}

export interface ImportSkillState {
  description?: string;
  name?: string;
  skillId?: string;
  status: 'created' | 'updated' | 'unchanged';
  success: boolean;
}
