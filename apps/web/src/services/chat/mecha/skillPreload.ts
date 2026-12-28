import { resourcesTreePrompt } from '@northcx/prompts';
import type { RuntimeSelectedSkill } from '@northcx/types';

import { agentSkillService } from '@/services/skill';
import { getToolStoreState } from '@/store/tool';
import { agentSkillsSelectors } from '@/store/tool/slices/agentSkills/selectors';
import { loadBuiltinSkill } from '@/store/tool/slices/builtin/loadBuiltinSkills';

interface PreloadedSkill {
  content: string;
  identifier: string;
  name: string;
}

interface PrepareSelectedSkillPreloadParams {
  message: string;
  selectedSkills?: RuntimeSelectedSkill[];
}

// Match <skill name="..." label="..." /> and legacy <action type="..." category="skill" ... />
const SKILL_TAG_REGEX = /<skill\b([^>]*)\/>/g;
const LEGACY_ACTION_TAG_REGEX = /<action\b([^>]*)\/>/g;

const getAttr = (attrs: string, name: string): string | undefined => {
  const match = new RegExp(`${name}="([^"]*)"`, 'i').exec(attrs);
  return match?.[1];
};

const extractSelectedSkillsFromText = (text: string): RuntimeSelectedSkill[] => {
  const parsedSkills: RuntimeSelectedSkill[] = [];

  // New format: <skill name="..." label="..." />
  for (const match of text.matchAll(SKILL_TAG_REGEX)) {
    const attrs = match[1] || '';
    const identifier = getAttr(attrs, 'name');
    if (!identifier) continue;
    parsedSkills.push({ identifier, name: getAttr(attrs, 'label') || identifier });
  }

  // Legacy format: <action type="..." category="skill" label="..." />
  for (const match of text.matchAll(LEGACY_ACTION_TAG_REGEX)) {
    const attrs = match[1] || '';
    if (getAttr(attrs, 'category') !== 'skill') continue;
    const identifier = getAttr(attrs, 'type');
    if (!identifier) continue;
    parsedSkills.push({ identifier, name: getAttr(attrs, 'label') || identifier });
  }

  return parsedSkills;
};

const resolveSelectedSkills = (
  message: string,
  selectedSkills?: RuntimeSelectedSkill[],
): RuntimeSelectedSkill[] => {
  const mergedSkills = [...(selectedSkills || []), ...extractSelectedSkillsFromText(message)];
  const seen = new Set<string>();

  return mergedSkills.reduce<RuntimeSelectedSkill[]>((acc, skill) => {
    if (!skill.identifier || seen.has(skill.identifier)) return acc;

    seen.add(skill.identifier);
    acc.push(skill);
    return acc;
  }, []);
};

const loadSkillContent = async (
  selectedSkill: RuntimeSelectedSkill,
): Promise<PreloadedSkill | undefined> => {
  const toolState = getToolStoreState();

  const builtinSkill = await loadBuiltinSkill(selectedSkill.identifier);

  if (builtinSkill) {
    return {
      content: builtinSkill.content,
      identifier: builtinSkill.identifier,
      name: builtinSkill.name,
    };
  }

  const listItem = agentSkillsSelectors
    .getAgentSkills(toolState)
    .find((skill) => skill.identifier === selectedSkill.identifier);

  const detail =
    (listItem && agentSkillsSelectors.getAgentSkillDetail(listItem.id)(toolState)) ||
    (listItem ? await agentSkillService.getById(listItem.id) : undefined) ||
    (await agentSkillService.getByIdentifier(selectedSkill.identifier));

  if (!detail?.content) return undefined;

  const hasResources = !!(detail.resources && Object.keys(detail.resources).length > 0);
  const content = hasResources
    ? detail.content + '\n\n' + resourcesTreePrompt(detail.name, detail.resources!)
    : detail.content;

  return {
    content,
    identifier: detail.identifier,
    name: detail.name,
  };
};

/**
 * Enrich selected skills with preloaded content from skill store.
 * Skills with available content get it attached directly, enabling
 * SelectedSkillInjector to inline the content into the user message
 * instead of constructing fake activateSkill tool-call preload messages.
 */
export const resolveSelectedSkillsWithContent = async ({
  message,
  selectedSkills,
}: PrepareSelectedSkillPreloadParams): Promise<RuntimeSelectedSkill[]> => {
  const resolved = resolveSelectedSkills(message, selectedSkills);

  if (resolved.length === 0) return [];

  const enriched = await Promise.all(
    resolved.map(async (skill) => {
      const loaded = await loadSkillContent(skill);
      return loaded ? { ...skill, content: loaded.content } : skill;
    }),
  );

  return enriched;
};
