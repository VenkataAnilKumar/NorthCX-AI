import { AgentBuilderIdentifier } from '@northcx/builtin-tool-agent-builder';
import { describe, expect, it } from 'vitest';

import { getAgentRuntimeConfig } from '../../index';
import { BUILTIN_AGENT_SLUGS } from '../../types';

const resolvePlugins = (plugins?: string[]) =>
  getAgentRuntimeConfig(BUILTIN_AGENT_SLUGS.agentBuilder, { plugins })?.plugins ?? [];

describe('AGENT_BUILDER runtime plugins', () => {
  it('adds a reply-language instruction only for an explicit preference', () => {
    const slug = BUILTIN_AGENT_SLUGS.agentBuilder;
    expect(getAgentRuntimeConfig(slug, {})?.systemRole).not.toMatch(/reply in|reply language/i);
    expect(getAgentRuntimeConfig(slug, { userLocale: 'ja-JP' })?.systemRole).toContain(
      'Preferred reply language: ja-JP.',
    );
  });

  it('always includes the Agent Builder tool', () => {
    expect(resolvePlugins()).toEqual([AgentBuilderIdentifier]);
  });

  it('strips conflicting agent-editing / orchestration tools', () => {
    const plugins = resolvePlugins([
      'northcx-agent-management',
      'northcx-group-management',
      'northcx-group-agent-builder',
      'northcx-agent',
    ]);

    expect(plugins).toEqual([AgentBuilderIdentifier]);
  });

  it('keeps functional plugins (web browsing, Gmail/Composio, etc.)', () => {
    const plugins = resolvePlugins([
      'northcx-web-browsing',
      'northcx-image-generation',
      'gmail',
      'northcx-agent-management', // conflicting → removed
    ]);

    expect(plugins).toEqual([
      AgentBuilderIdentifier,
      'northcx-web-browsing',
      'northcx-image-generation',
      'gmail',
    ]);
  });
});
