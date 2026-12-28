import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';

import enUS from '@/locales/default/plugin';

import { getMcpManifestSummary } from './mcpManifestSummary';

const i18n = createInstance();
await i18n.init({
  fallbackLng: 'en-US',
  resources: { 'en-US': { plugin: enUS } },
});

const summary = (manifest: Parameters<typeof getMcpManifestSummary>[0]) =>
  getMcpManifestSummary(manifest, i18n.getFixedT('en-US', 'plugin'), 'en-US');

describe('MCP preview capability summary', () => {
  it.each([undefined, []])('omits missing or empty capabilities (%s)', (empty) => {
    expect(summary({ api: [{}, {}, {}], prompts: empty, resources: empty })).toBe('3 tools');
  });

  it('uses singular counts and a localized list for mixed capabilities', () => {
    expect(summary({ api: [{}], prompts: [{}], resources: [{}] })).toBe(
      '1 prompt, 1 resource, and 1 tool',
    );
    expect(summary({ api: [{}, {}], prompts: [{}, {}], resources: [{}, {}] })).toBe(
      '2 prompts, 2 resources, and 2 tools',
    );
  });

  it('handles a successful connection with no capabilities', () => {
    expect(summary({ api: [], prompts: [], resources: [] })).toBe(
      'No tools, prompts, or resources',
    );
  });

  it('does not require tools when the server only provides prompts or resources', () => {
    expect(summary({ api: [], prompts: [{}] })).toBe('1 prompt');
    expect(summary({ api: [], resources: [{}] })).toBe('1 resource');
  });
});
