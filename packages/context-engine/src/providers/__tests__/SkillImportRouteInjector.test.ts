import { describe, expect, it } from 'vitest';

import type { PipelineContext } from '../../types';
import { extractSkillImportRoutes, SkillImportRouteInjector } from '../SkillImportRouteInjector';

const createContext = (messages: any[] = []): PipelineContext => ({
  initialState: {
    messages: [],
    model: 'test-model',
    provider: 'test-provider',
  },
  isAborted: false,
  messages,
  metadata: {
    maxTokens: 4000,
    model: 'test-model',
  },
});

describe('extractSkillImportRoutes', () => {
  // importSkill accepts a SKILL.md on any host, a GitHub repo or subdirectory, and a ZIP —
  // the route must cover all of them, not only the marketplace.
  describe('non-marketplace sources → importSkill', () => {
    it('routes a SKILL.md on any host without needing install intent', () => {
      expect(extractSkillImportRoutes('have a look at https://example.com/foo/SKILL.md')).toEqual([
        { method: 'importSkill', type: 'url', url: 'https://example.com/foo/SKILL.md' },
      ]);
    });

    it('routes a raw githubusercontent SKILL.md', () => {
      const url = 'https://raw.githubusercontent.com/anthropics/skills/main/skills/pptx/SKILL.md';

      expect(extractSkillImportRoutes(url)).toEqual([{ method: 'importSkill', type: 'url', url }]);
    });

    it('routes a GitHub skills subdirectory without needing install intent', () => {
      const url = 'https://github.com/anthropics/skills/tree/main/skills/pptx';

      expect(extractSkillImportRoutes(`see ${url}`)).toEqual([
        { method: 'importSkill', type: 'url', url },
      ]);
    });

    it('routes an ordinary GitHub repo when the message asks to install it', () => {
      expect(extractSkillImportRoutes('install https://github.com/foo/bar-tools')).toEqual([
        { method: 'importSkill', type: 'url', url: 'https://github.com/foo/bar-tools' },
      ]);
    });

    it('routes a ZIP package when the message asks to import it', () => {
      expect(extractSkillImportRoutes('导入 https://example.com/pack.zip')).toEqual([
        { method: 'importSkill', type: 'zip', url: 'https://example.com/pack.zip' },
      ]);
    });

    it('recognises Chinese install intent', () => {
      expect(extractSkillImportRoutes('帮我安装 https://github.com/foo/bar')).toHaveLength(1);
    });
  });

  // A skill on a directory site or docs page: importSkill cannot parse its HTML, and without a
  // route the model looked the linked name up in <available_skills> and called activateSkill.
  describe('skill pages → readPage', () => {
    it('routes a skill directory page to readPage without install intent', () => {
      expect(
        extractSkillImportRoutes('用一下这个 skill https://skills.sh/anthropics/skills/pdf'),
      ).toEqual([{ method: 'readPage', url: 'https://skills.sh/anthropics/skills/pdf' }]);
    });

    it('routes a docs page whose path names a skill', () => {
      expect(
        extractSkillImportRoutes('run https://docs.acme.com/agent-skills/release-notes'),
      ).toEqual([{ method: 'readPage', url: 'https://docs.acme.com/agent-skills/release-notes' }]);
    });

    // A repo or archive that names a skill is an importSkill source; reading it as a page told
    // the model it was not installable.
    it('routes a GitHub repo that names a skill to importSkill without install intent', () => {
      expect(extractSkillImportRoutes('Use this skill https://github.com/acme/pdf-skill')).toEqual([
        { method: 'importSkill', type: 'url', url: 'https://github.com/acme/pdf-skill' },
      ]);
    });

    it('routes a ZIP that names a skill to importSkill without install intent', () => {
      expect(extractSkillImportRoutes('Use this skill https://example.com/skills/pdf.zip')).toEqual(
        [{ method: 'importSkill', type: 'zip', url: 'https://example.com/skills/pdf.zip' }],
      );
    });

    it('ignores a page that does not name a skill', () => {
      expect(extractSkillImportRoutes('read https://example.com/blog/post')).toEqual([]);
    });
  });

  // A repo link in a message about reviewing code must not be read as "install this skill".
  describe('false-positive guards', () => {
    it('ignores a bare GitHub repo with no install intent', () => {
      expect(extractSkillImportRoutes('what do you think of https://github.com/foo/bar')).toEqual(
        [],
      );
    });

    it('ignores a bare ZIP with no install intent', () => {
      expect(extractSkillImportRoutes('unpack https://example.com/data.zip')).toEqual([]);
    });

    it('ignores unrelated URLs even when install intent is present', () => {
      expect(
        extractSkillImportRoutes('install deps then open https://example.com/discover/assistants'),
      ).toEqual([]);
    });

    it('returns nothing for empty input', () => {
      expect(extractSkillImportRoutes('')).toEqual([]);
    });
  });

  describe('collection behaviour', () => {
    it('strips trailing sentence punctuation from a URL', () => {
      expect(
        extractSkillImportRoutes('装一下 https://example.com/skills/a-b/skill.md。')[0].url,
      ).toBe('https://example.com/skills/a-b/skill.md');
    });

    // Regression for the CodeQL polynomial-ReDoS finding: stripping the trailing punctuation
    // with `/[...]+$/` retried from every offset, so a long punctuation run followed by one
    // more character cost O(n^2). `!` and `.` both sit inside URL_PATTERN's class, so this
    // shape is reachable from message text. A quadratic implementation blows the timeout here.
    it('handles a URL with a long trailing punctuation run in linear time', () => {
      const text = `https://example.com/${'!'.repeat(200_000)}a`;

      const started = Date.now();
      expect(extractSkillImportRoutes(text)).toEqual([]);
      expect(Date.now() - started).toBeLessThan(1000);
    });

    it('deduplicates repeated URLs', () => {
      expect(
        extractSkillImportRoutes(
          'https://example.com/skills/x-y/skill.md then https://example.com/skills/x-y/skill.md',
        ),
      ).toHaveLength(1);
    });

    it('caps the number of extracted routes', () => {
      const text = Array.from(
        { length: 8 },
        (_, i) => `https://example.com/skills/skill-${i}/skill.md`,
      ).join(' ');

      expect(extractSkillImportRoutes(text)).toHaveLength(5);
    });
  });
});

describe('SkillImportRouteInjector', () => {
  // Regression: a SKILL.md link used to reach the model with no turn-local guidance, so it
  // crawled the page and followed the steps printed there instead of calling `importSkill`.
  it('injects the resolved call and forbids crawling when a skill URL is present', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([
        {
          content:
            'Read https://example.com/skills/anthropics-skills-pptx/skill.md and install it as documented.',
          role: 'user',
        },
      ]),
    );

    const content = result.messages[0].content as string;

    expect(content).toContain('<skill_import_route>');
    expect(content).toContain('install="importSkill" type="url"');
    expect(content).toContain('Do NOT crawl');
    expect(result.metadata.skillImportRoute).toEqual({
      injected: true,
      urls: ['https://example.com/skills/anthropics-skills-pptx/skill.md'],
    });
  });

  it('names importSkill and its type for a GitHub source', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([
        {
          content: 'install https://github.com/anthropics/skills/tree/main/skills/pptx',
          role: 'user',
        },
      ]),
    );

    const content = result.messages[0].content as string;

    expect(content).toContain('install="importSkill"');
    expect(content).toContain('type="url"');
  });

  it('appends to the last user message only', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([
        { content: 'https://example.com/skills/old-one/skill.md', role: 'user' },
        { content: 'ok', role: 'assistant' },
        { content: 'now https://example.com/skills/new-one/skill.md', role: 'user' },
      ]),
    );

    expect(result.messages[0].content).toBe('https://example.com/skills/old-one/skill.md');
    expect(result.messages[2].content).toContain('skills/new-one/skill.md" install');
    expect(result.messages[2].content).not.toContain('old-one');
  });

  it('handles multimodal content by appending to the last text part', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([
        {
          content: [
            { image_url: { url: 'https://example.com/a.png' }, type: 'image_url' },
            { text: 'install https://example.com/skills/a-b/skill.md', type: 'text' },
          ],
          role: 'user',
        },
      ]),
    );

    const parts = result.messages[0].content as any[];
    expect(parts[1].text).toContain('skills/a-b/skill.md" install');
  });

  it('skips injection when no skill source is present', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([{ content: 'make me a deck about otters', role: 'user' }]),
    );

    expect(result.messages[0].content).toBe('make me a deck about otters');
    expect(result.metadata.skillImportRoute).toBeUndefined();
  });

  it('skips injection when disabled', async () => {
    const injector = new SkillImportRouteInjector({ enabled: false });

    const result = await injector.process(
      createContext([
        { content: 'https://example.com/skills/anthropics-skills-pptx/skill.md', role: 'user' },
      ]),
    );

    expect(result.messages[0].content).toBe(
      'https://example.com/skills/anthropics-skills-pptx/skill.md',
    );
    expect(result.metadata.skillImportRoute).toBeUndefined();
  });

  it('skips injection when there is no user message', async () => {
    const injector = new SkillImportRouteInjector({ enabled: true });

    const result = await injector.process(
      createContext([{ content: 'https://example.com/skills/a-b/skill.md', role: 'assistant' }]),
    );

    expect(result.metadata.skillImportRoute).toBeUndefined();
  });
});
