'use client';

import { builtinTools } from '@northcx/builtin-tools';
import { DEFAULT_INBOX_AVATAR, DEFAULT_INBOX_TITLE } from '@northcx/const';
import type { BuiltinToolManifest, NorthCXPluginApi } from '@northcx/types';

import type { ToolRenderFixture } from '../lifecycleMode';
import { buildSchemaSample, humanize, single, type ToolsetFixtureModule } from './_helpers';
import claudeCode from './claude-code';
import codex from './codex';
import devin from './devin';
import github from './github';
import kimiCode from './kimi-code';
import linear from './linear';
import northcxActivator from './northcx-activator';
import northcxAgent from './northcx-agent';
import northcxAgentBuilder from './northcx-agent-builder';
import northcxAgentDocuments from './northcx-agent-documents';
import northcxAgentManagement from './northcx-agent-management';
import northcxBrowser from './northcx-browser';
import northcxCloudSandbox from './northcx-cloud-sandbox';
import northcxGroupAgentBuilder from './northcx-group-agent-builder';
import northcxGroupManagement from './northcx-group-management';
import northcxImageGeneration from './northcx-image-generation';
import northcxKnowledgeBase from './northcx-knowledge-base';
import northcxLocalSystem from './northcx-local-system';
import northcxNotebook from './northcx-notebook';
import northcxPageAgent from './northcx-page-agent';
import northcxSkillStore from './northcx-skill-store';
import northcxSkills from './northcx-skills';
import northcxTask from './northcx-task';
import northcxUserInteraction from './northcx-user-interaction';
import northcxUserMemory from './northcx-user-memory';
import northcxWebBrowsing from './northcx-web-browsing';
import { northcxAuv } from './northcxAuv';

export type { ToolRenderFixture, ToolRenderFixtureVariant } from '../lifecycleMode';

export interface ToolRenderMeta {
  api?: NorthCXPluginApi;
  apiName: string;
  description?: string;
  identifier: string;
  toolsetDescription?: string;
  toolsetName: string;
}

export const DEVTOOLS_GROUP_ID = 'devtools-preview-group';

/**
 * Identity for the seeded Aggregate-preview conversation. The fixture messages
 * resolve their avatar/name through this agentId, so seeding `agentMap` with
 * this meta makes the preview turn read as "NorthCX AI" instead of the
 * unresolved-agent fallback ("Unnamed Assistant").
 */
export const DEVTOOLS_AGENT_ID = 'devtools-render-gallery';

export const DEVTOOLS_AGENT_META = {
  avatar: DEFAULT_INBOX_AVATAR,
  title: DEFAULT_INBOX_TITLE,
};

export const DEVTOOLS_GROUP_DETAIL = {
  agents: [
    {
      avatar: '🧭',
      backgroundColor: '#E8F3FF',
      id: 'researcher-agent',
      title: 'Researcher',
    },
    {
      avatar: '🛠',
      backgroundColor: '#FFF3E8',
      id: 'builder-agent',
      title: 'Builder',
    },
  ],
  avatar: '👥',
  backgroundColor: '#EEF2FF',
  description: 'Fixture group used by /devtools to preview grouped task renders.',
  id: DEVTOOLS_GROUP_ID,
  title: 'Devtools Preview Group',
};

const toolsetModules: ToolsetFixtureModule[] = [
  claudeCode,
  codex,
  devin,
  github,
  kimiCode,
  linear,
  northcxActivator,
  northcxAgent,
  northcxAgentBuilder,
  northcxAgentDocuments,
  northcxAgentManagement,
  northcxAuv,
  northcxBrowser,
  northcxCloudSandbox,
  northcxGroupAgentBuilder,
  northcxGroupManagement,
  northcxImageGeneration,
  northcxKnowledgeBase,
  northcxLocalSystem,
  northcxNotebook,
  northcxPageAgent,
  northcxSkillStore,
  northcxSkills,
  northcxTask,
  northcxUserInteraction,
  northcxUserMemory,
  northcxWebBrowsing,
];

const fixtureRegistry = new Map<string, ToolRenderFixture>();
const customToolsets = new Map<string, ToolsetFixtureModule>();

for (const toolset of toolsetModules) {
  customToolsets.set(toolset.identifier, toolset);
  for (const [apiName, fixture] of Object.entries(toolset.fixtures)) {
    fixtureRegistry.set(`${toolset.identifier}:${apiName}`, fixture);
  }
}

const manifestByIdentifier = new Map<string, BuiltinToolManifest>(
  builtinTools.map((tool) => [tool.identifier, tool.manifest]),
);

export const getToolRenderFixture = (
  identifier: string,
  apiName: string,
  api?: NorthCXPluginApi,
): ToolRenderFixture => {
  const fixture = fixtureRegistry.get(`${identifier}:${apiName}`);
  if (fixture) return fixture;

  return single({
    args: buildSchemaSample(api?.parameters, apiName) || {},
  });
};

export const getToolRenderMeta = (identifier: string, apiName: string): ToolRenderMeta => {
  const manifest = manifestByIdentifier.get(identifier);
  const api = manifest?.api.find((item) => item.name === apiName);
  const customToolset = customToolsets.get(identifier);
  const customApi = customToolset?.apiList?.find((item) => item.name === apiName);

  return {
    api,
    apiName,
    description: api?.description || customApi?.description,
    identifier,
    toolsetDescription: manifest?.meta.description || customToolset?.meta?.description,
    toolsetName: manifest?.meta.title || customToolset?.meta?.title || humanize(identifier),
  };
};
