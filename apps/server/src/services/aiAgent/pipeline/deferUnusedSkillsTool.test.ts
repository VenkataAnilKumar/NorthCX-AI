import {
  getSystemPrompt as getActivatorSystemPrompt,
  getSystemPromptForShareVisitor as getActivatorSystemPromptForShareVisitor,
  NorthCXActivatorIdentifier,
  NorthCXActivatorManifest,
} from '@northcx/builtin-tool-activator';
import {
  LegacySkillsIdentifier,
  resolveSkillsManifest,
  SkillsApiName,
  SkillsIdentifier,
  SkillsManifest,
} from '@northcx/builtin-tool-skills';
import { generateToolsFromManifest, type NorthCXToolManifest } from '@northcx/context-engine';
import type { UIChatMessage } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import { deferUnusedSkillsTool, type DeferUnusedSkillsToolParams } from './deferUnusedSkillsTool';

const authoringApis = [
  SkillsApiName.listSkills,
  SkillsApiName.getSkill,
  SkillsApiName.createSkill,
  SkillsApiName.updateSkill,
];

const webBrowsingManifest: NorthCXToolManifest = {
  api: [{ description: 'Search the web', name: 'search', parameters: {} }],
  identifier: 'northcx-web-browsing',
  meta: { description: 'Web search', title: 'Web Browsing' },
  type: 'builtin',
};

const skillStoreManifest: NorthCXToolManifest = {
  api: [{ description: 'Import a skill', name: 'importFromMarket', parameters: {} }],
  identifier: 'northcx-skill-store',
  meta: { description: 'Skill Store', title: 'Skill Store' },
  type: 'builtin',
};

type UniformTool = ReturnType<typeof generateToolsFromManifest>[number];

type ToolSet = DeferUnusedSkillsToolParams['toolSet'] & {
  enabledToolIds: string[];
  tools: UniformTool[];
};

const buildToolSet = (
  skillsManifest: NorthCXToolManifest = { ...SkillsManifest } as NorthCXToolManifest,
): ToolSet => {
  const manifestMap: Record<string, NorthCXToolManifest> = {
    [NorthCXActivatorIdentifier]: { ...NorthCXActivatorManifest },
    [SkillsIdentifier]: skillsManifest,
    'northcx-skill-store': { ...skillStoreManifest },
    'northcx-web-browsing': { ...webBrowsingManifest },
  };

  return {
    activatableToolIds: [],
    enabledToolIds: [NorthCXActivatorIdentifier, SkillsIdentifier, 'northcx-web-browsing'],
    executorMap: {},
    manifestMap,
    sourceMap: {
      [NorthCXActivatorIdentifier]: 'builtin',
      [SkillsIdentifier]: 'builtin',
      'northcx-skill-store': 'builtin',
      'northcx-web-browsing': 'builtin',
    },
    tools: [
      ...generateToolsFromManifest(manifestMap[NorthCXActivatorIdentifier]),
      ...generateToolsFromManifest(manifestMap[SkillsIdentifier]),
      ...generateToolsFromManifest(manifestMap['northcx-web-browsing']),
    ],
  };
};

const buildParams = (
  overrides: Partial<Omit<DeferUnusedSkillsToolParams, 'toolSet'> & { toolSet: ToolSet }> = {},
): DeferUnusedSkillsToolParams & { toolSet: ToolSet } => ({
  agentChatConfig: {},
  allMessages: [{ content: 'Hello', id: 'u-1', role: 'user' } as UIChatMessage],
  operationSkillSet: { enabledPluginIds: [], skills: [] },
  toolSet: buildToolSet(),
  ...overrides,
});

const skillsToolNames = (toolSet: ToolSet) =>
  toolSet.tools
    .map((tool) => tool.function.name)
    .filter((name) => name.startsWith(`${SkillsIdentifier}____`));

const skillsTool = (apiName: string) => `${SkillsIdentifier}____${apiName}`;

const expectUntouched = (params: DeferUnusedSkillsToolParams & { toolSet: ToolSet }) => {
  expect(deferUnusedSkillsTool(params)).toBe(false);
  expect(params.toolSet.enabledToolIds).toContain(SkillsIdentifier);
  expect(params.toolSet.manifestMap[SkillsIdentifier].api).toHaveLength(SkillsManifest.api.length);
  expect(skillsToolNames(params.toolSet)).toHaveLength(SkillsManifest.api.length);
  expect(params.toolSet.deferredManifestMap).toBeUndefined();
};

describe('deferUnusedSkillsTool', () => {
  it('keeps the sandbox shell, exportFile and authoring while deferring the skill APIs', () => {
    const params = buildParams();
    const { toolSet } = params;
    const fullManifest = toolSet.manifestMap[SkillsIdentifier];

    expect(deferUnusedSkillsTool(params)).toBe(true);

    // The always-on shell is still enabled and callable.
    expect(toolSet.enabledToolIds).toEqual([
      NorthCXActivatorIdentifier,
      SkillsIdentifier,
      'northcx-web-browsing',
    ]);
    expect(skillsToolNames(toolSet)).toEqual([
      skillsTool(SkillsApiName.runCommand),
      skillsTool(SkillsApiName.getCommandOutput),
      skillsTool(SkillsApiName.exportFile),
      ...authoringApis.map(skillsTool),
    ]);
    expect(toolSet.manifestMap[SkillsIdentifier].api.map((api) => api.name)).toEqual([
      SkillsApiName.runCommand,

      SkillsApiName.getCommandOutput,

      SkillsApiName.exportFile,
      ...authoringApis,
    ]);
    expect(toolSet.manifestMap[SkillsIdentifier].systemRole).toContain('{{sandbox_workspace}}');
    expect(toolSet.manifestMap[SkillsIdentifier].systemRole).not.toContain('activateSkill');

    // The full manifest waits for a mid-run skill install.
    expect(toolSet.deferredManifestMap).toEqual({ [SkillsIdentifier]: fullManifest });

    // Other tools are untouched.
    expect(toolSet.tools.some((t) => t.function.name.startsWith('northcx-web-browsing____'))).toBe(
      true,
    );

    // The activator stops pointing at `activateSkill` but keeps skill store discovery.
    const activatorRole = toolSet.manifestMap[NorthCXActivatorIdentifier].systemRole;
    expect(activatorRole).toBe(getActivatorSystemPrompt({ withSkills: false }));
    expect(activatorRole).toContain('<skill_store_discovery>');
    expect(activatorRole).not.toContain('activateSkill');
  });

  it('keeps only file export on a routed device without skills', () => {
    const deviceManifest = resolveSkillsManifest({ executionEnv: 'device' }) as NorthCXToolManifest;
    const params = buildParams({ toolSet: buildToolSet(deviceManifest) });
    const { toolSet } = params;

    expect(deferUnusedSkillsTool(params)).toBe(true);

    expect(toolSet.enabledToolIds).toContain(SkillsIdentifier);
    expect(skillsToolNames(toolSet)).toEqual([
      skillsTool(SkillsApiName.exportFile),
      ...authoringApis.map(skillsTool),
    ]);
    expect(toolSet.manifestMap[SkillsIdentifier].api[0].humanIntervention).toBe('required');
    expect(toolSet.deferredManifestMap).toEqual({ [SkillsIdentifier]: deviceManifest });
    // Routing stays in place for the promotion.
    expect(toolSet.sourceMap[SkillsIdentifier]).toBe('builtin');
  });

  it('leaves the tool alone when at least one skill is available', () => {
    expectUntouched(
      buildParams({
        operationSkillSet: {
          enabledPluginIds: ['northcx'],
          skills: [{ description: 'CLI', identifier: 'northcx', name: 'NorthCX' }],
        },
      }),
    );
  });

  it('leaves the tool alone when the skill set could not be built', () => {
    expectUntouched(buildParams({ operationSkillSet: undefined }));
  });

  it('does nothing when the tools engine reported no enabled tool ids', () => {
    const params = buildParams();
    const toolSet = { ...params.toolSet, enabledToolIds: undefined };

    expect(deferUnusedSkillsTool({ ...params, toolSet })).toBe(false);
    expect(toolSet.deferredManifestMap).toBeUndefined();
  });

  it('leaves the tool alone when history already called builtin-skills', () => {
    expectUntouched(
      buildParams({
        allMessages: [
          { content: 'Run my skill', id: 'u-1', role: 'user' } as UIChatMessage,
          {
            content: 'Loaded',
            id: 't-1',
            plugin: { apiName: 'activateSkill', identifier: SkillsIdentifier },
            role: 'tool',
          } as unknown as UIChatMessage,
          { content: 'Continue', id: 'u-2', role: 'user' } as UIChatMessage,
        ],
      }),
    );
  });

  it('still defers the skill APIs after earlier turns used the sandbox shell', () => {
    const params = buildParams({
      allMessages: [
        {
          content: 'done',
          id: 't-1',
          plugin: { apiName: SkillsApiName.runCommand, identifier: SkillsIdentifier },
          role: 'tool',
        } as unknown as UIChatMessage,
        { content: 'Run another', id: 'u-2', role: 'user' } as UIChatMessage,
      ],
    });

    expect(deferUnusedSkillsTool(params)).toBe(true);
    expect(skillsToolNames(params.toolSet)).toEqual([
      skillsTool(SkillsApiName.runCommand),
      skillsTool(SkillsApiName.getCommandOutput),
      skillsTool(SkillsApiName.exportFile),
      ...authoringApis.map(skillsTool),
    ]);
  });

  it('leaves the tool alone when history called a skill API under the pre-rename id', () => {
    expectUntouched(
      buildParams({
        allMessages: [
          {
            content: 'Loaded',
            id: 't-1',
            plugin: { apiName: 'activateSkill', identifier: LegacySkillsIdentifier },
            role: 'tool',
          } as unknown as UIChatMessage,
          { content: 'Continue', id: 'u-2', role: 'user' } as UIChatMessage,
        ],
      }),
    );
  });

  it('leaves the tool alone when history has grouped builtin-skills tool calls', () => {
    expectUntouched(
      buildParams({
        allMessages: [
          {
            children: [
              {
                tools: [{ apiName: 'execScript', id: 'call_1', identifier: SkillsIdentifier }],
              },
            ],
            content: '',
            id: 'grp-1',
            role: 'assistantGroup',
          } as unknown as UIChatMessage,
        ],
      }),
    );
  });

  it('leaves the tool alone when a skill was loaded through the activator fallback', () => {
    expectUntouched(
      buildParams({
        allMessages: [
          {
            content: 'Skill loaded',
            id: 't-1',
            plugin: { apiName: 'activateTools', identifier: NorthCXActivatorIdentifier },
            pluginState: { activatedSkills: [{ id: 'skl_1', name: 'pptx' }], activatedTools: [] },
            role: 'tool',
          } as unknown as UIChatMessage,
          { content: 'Now read its reference', id: 'u-2', role: 'user' } as UIChatMessage,
        ],
      }),
    );
  });

  it('leaves the tool alone in custom mode, goal turns, exclusivePluginIds, or evalAllowedTools', () => {
    expectUntouched(buildParams({ agentChatConfig: { toolMode: 'custom' } }));
    expectUntouched(buildParams({ isGoalTurn: true }));
    expectUntouched(buildParams({ exclusivePluginIds: [SkillsIdentifier] }));
    expectUntouched(buildParams({ exclusivePluginIds: [LegacySkillsIdentifier] }));
    expectUntouched(
      buildParams({ evalAllowedTools: [`${LegacySkillsIdentifier}____activateSkill`] }),
    );
    expectUntouched(buildParams({ evalAllowedTools: [skillsTool(SkillsApiName.activateSkill)] }));
  });

  it('drops builtin-skills completely on share runs with 0 surviving skills and updates activator', () => {
    const params = buildParams({ isShareRun: true });
    const { toolSet } = params;
    toolSet.manifestMap[NorthCXActivatorIdentifier] = {
      ...NorthCXActivatorManifest,
      systemRole: getActivatorSystemPromptForShareVisitor({ withSkills: true }),
    };

    expect(deferUnusedSkillsTool(params)).toBe(true);
    expect(toolSet.enabledToolIds).not.toContain(SkillsIdentifier);
    expect(skillsToolNames(toolSet)).toEqual([]);
    expect(toolSet.manifestMap[SkillsIdentifier]).toBeUndefined();
    expect(toolSet.sourceMap[SkillsIdentifier]).toBeUndefined();
    // A visitor cannot install skills, so nothing is kept for later.
    expect(toolSet.deferredManifestMap).toBeUndefined();
    expect(toolSet.manifestMap[NorthCXActivatorIdentifier].systemRole).toBe(
      getActivatorSystemPromptForShareVisitor({ withSkills: false }),
    );
  });

  it('also drops northcx-activator on share runs when no other activatable tools remain', () => {
    const params = buildParams({ isShareRun: true });
    const { toolSet } = params;
    delete toolSet.manifestMap['northcx-skill-store'];

    expect(deferUnusedSkillsTool(params)).toBe(true);
    expect(toolSet.manifestMap[SkillsIdentifier]).toBeUndefined();
    expect(toolSet.manifestMap[NorthCXActivatorIdentifier]).toBeUndefined();
    expect(toolSet.enabledToolIds).not.toContain(NorthCXActivatorIdentifier);
  });
});
