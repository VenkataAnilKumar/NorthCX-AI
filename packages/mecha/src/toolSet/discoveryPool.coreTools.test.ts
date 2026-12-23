import { AttachmentsManifest } from '@northcx/builtin-tool-attachments';
import { CloudSandboxManifest } from '@northcx/builtin-tool-cloud-sandbox';
import { KnowledgeBaseManifest } from '@northcx/builtin-tool-knowledge-base';
import { LocalSystemManifest } from '@northcx/builtin-tool-local-system';
import { MemoryManifest } from '@northcx/builtin-tool-memory';
import { WebBrowsingManifest } from '@northcx/builtin-tool-web-browsing';
import { createEnableChecker, ToolsEngine } from '@northcx/context-engine';
import { describe, expect, it } from 'vitest';

import { initialToolSelection } from './discoveryPool';
import { assembleManifestPool } from './manifestPool';
import { resolveToolRules } from './resolveToolRules';
import type { ToolRuleRequest } from './types';

const firstRequestFunctions = (overrides: Partial<ToolRuleRequest> = {}) => {
  const request: ToolRuleRequest = {
    agent: { chatConfig: { enableAgentMode: true }, plugins: [] },
    executionTarget: 'local',
    hasEnabledKnowledgeBases: true,
    hasOversizedFiles: true,
    localExecutionReady: true,
    memoryEnabled: true,
    model: { canUseFC: true },
    ...overrides,
  };
  const policy = resolveToolRules(request);
  const engine = new ToolsEngine({
    defaultToolIds: policy.defaultToolIds,
    enableChecker: createEnableChecker({ rules: policy.rules }),
    functionCallChecker: () => request.model.canUseFC,
    manifestSchemas: assembleManifestPool(
      {
        additional: [
          AttachmentsManifest,
          CloudSandboxManifest,
          KnowledgeBaseManifest,
          LocalSystemManifest,
          MemoryManifest,
          WebBrowsingManifest,
        ],
      },
      { excludedIdentifiers: policy.excludedIdentifiers },
    ).manifests,
  });
  return (
    engine
      .generateToolsDetailed({
        model: 'gpt-4',
        provider: 'openai',
        ...initialToolSelection(
          request.agent.plugins ? [...request.agent.plugins] : undefined,
          request.agent.chatConfig,
        ),
      })
      .tools?.map((tool) => tool.function.name) ?? []
  );
};

describe('first-call core tools', () => {
  it('can read a local file and page a large attachment without an activation turn', () => {
    const functions = firstRequestFunctions();
    expect(functions).toContain('northcx-local-system____readFile');
    expect(functions).toContain('northcx-attachments____readAttachment');
    expect(functions.some((name) => name.startsWith('northcx-web-browsing____'))).toBe(true);
    expect(
      functions.some(
        (name) =>
          name.startsWith('northcx-knowledge-base____') ||
          name.startsWith('northcx-user-memory____'),
      ),
    ).toBe(false);
    expect(functions).not.toContain('northcx-cloud-sandbox____executeCode');
  });

  it('can execute in the selected sandbox without predeclaring a local executor', () => {
    const functions = firstRequestFunctions({ executionTarget: 'sandbox' });
    expect(functions).toContain('northcx-cloud-sandbox____executeCode');
    expect(functions).not.toContain('northcx-local-system____readFile');
  });

  it('keeps unready devices, small attachments and revoked tools out of the request', () => {
    const functions = firstRequestFunctions({
      localExecutionReady: false,
      hasOversizedFiles: false,
      disabledPluginIds: ['northcx-web-browsing'],
    });
    expect(functions).not.toContain('northcx-local-system____readFile');
    expect(functions).not.toContain('northcx-attachments____readAttachment');
    expect(functions.some((name) => name.startsWith('northcx-web-browsing____'))).toBe(false);
  });

  it('normalizes legacy enableAgentMode=false configs to Agent mode core tools', () => {
    const functions = firstRequestFunctions({
      agent: { chatConfig: { enableAgentMode: false }, plugins: [] },
    });
    expect(functions).toContain('northcx-attachments____readAttachment');
    expect(functions).toContain('northcx-local-system____readFile');
  });

  it('does not widen an explicitly custom toolset', () => {
    const functions = firstRequestFunctions({
      agent: { chatConfig: { toolMode: 'custom' }, plugins: ['northcx-web-browsing'] },
    });
    expect(functions.some((name) => name.startsWith('northcx-web-browsing____'))).toBe(true);
    expect(functions).not.toContain('northcx-local-system____readFile');
    expect(functions).not.toContain('northcx-attachments____readAttachment');
  });
});
