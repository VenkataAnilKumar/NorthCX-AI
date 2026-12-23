import type * as BusinessConst from '@northcx/business-const';
import { describe, expect, it, vi } from 'vitest';

import { northcxHubCliGuide, northcxHubCliGuideBlock } from './northcxHubCliGuide';
import { buildHeterogeneousPrompt, HeterogeneousPromptEngine } from './promptEngine';

vi.mock('@northcx/business-const', async (importOriginal) => ({
  ...(await importOriginal<typeof BusinessConst>()),
  BRANDING_CLI_PACKAGE: '@example/cli',
}));

describe('HeterogeneousPromptEngine', () => {
  it('orders system context, provider context, user prompt, and images', () => {
    expect(
      buildHeterogeneousPrompt({
        imageList: [{ id: 'image-1', url: 'https://example.com/image.png' }],
        prompt: '<refer_topic name="Previous" id="topic-ref" />\nSummarize it',
        systemContext: 'Workspace context',
      }),
    ).toEqual([
      { text: 'Workspace context', type: 'text' },
      {
        text: expect.stringContaining('`lh topic view <topic-id>`'),
        type: 'text',
      },
      {
        text: '<refer_topic name="Previous" id="topic-ref" />\nSummarize it',
        type: 'text',
      },
      {
        source: { id: 'image-1', type: 'url', url: 'https://example.com/image.png' },
        type: 'image',
      },
    ]);
  });

  it('does not add topic guidance to unrelated prompts', () => {
    expect(new HeterogeneousPromptEngine({ prompt: 'Hello' }).process()).toEqual([
      { text: 'Hello', type: 'text' },
    ]);
  });

  it('introduces the NorthCX CLI once, when the session is new', () => {
    const blocks = buildHeterogeneousPrompt({
      isNewSession: true,
      prompt: 'Draft a doc',
      systemContext: 'Workspace context',
    });

    expect(blocks).toEqual([
      { text: 'Workspace context', type: 'text' },
      northcxHubCliGuideBlock,
      { text: 'Draft a doc', type: 'text' },
    ]);
  });

  it('omits the NorthCX CLI introduction on a resumed session', () => {
    expect(buildHeterogeneousPrompt({ isNewSession: false, prompt: 'Draft a doc' })).toEqual([
      { text: 'Draft a doc', type: 'text' },
    ]);
  });

  it('tells a new session both how to reach the platform and how to read a referenced topic', () => {
    const blocks = buildHeterogeneousPrompt({
      isNewSession: true,
      prompt: '<refer_topic name="Previous" id="topic-ref" />\nSummarize it',
    });

    expect(blocks.map((block) => block.type === 'text' && block.text)).toEqual([
      northcxHubCliGuide,
      expect.stringContaining('`lh topic view <topic-id>`'),
      '<refer_topic name="Previous" id="topic-ref" />\nSummarize it',
    ]);
  });

  it('recognizes markdown-escaped topic tags', () => {
    const blocks = buildHeterogeneousPrompt({
      prompt: '\\<refer\\_topic name="Previous" id="topic-ref" />',
    });

    expect(blocks[0]).toEqual({
      text: expect.stringContaining('`lh topic view <topic-id>`'),
      type: 'text',
    });
  });
});
