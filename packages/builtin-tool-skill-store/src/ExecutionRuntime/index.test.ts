import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SkillStoreExecutionRuntime, type SkillStoreRuntimeService } from './index';

const importResult = { skill: { id: 's1', name: 'My Skill' }, status: 'created' as const };

const createService = (): SkillStoreRuntimeService => ({
  importFromGitHub: vi.fn().mockResolvedValue(importResult),
  importFromUrl: vi.fn().mockResolvedValue(importResult),
  importFromZipUrl: vi.fn().mockResolvedValue(importResult),
  onSkillImported: vi.fn().mockResolvedValue(undefined),
});

describe('SkillStoreExecutionRuntime — direct/local invoke refresh', () => {
  let service: SkillStoreRuntimeService;
  let runtime: SkillStoreExecutionRuntime;

  beforeEach(() => {
    service = createService();
    runtime = new SkillStoreExecutionRuntime({ service });
  });

  it('refreshes the skills list inline after a successful importSkill', async () => {
    const result = await runtime.importSkill({ type: 'url', url: 'https://example.com/skill' });

    expect(result.success).toBe(true);
    expect(service.onSkillImported).toHaveBeenCalledTimes(1);
  });

  it('includes skill description in the importSkill result when provided', async () => {
    const withDesc = {
      skill: { description: 'Formats executive decision memos.', id: 's2', name: 'q4-helper' },
      status: 'created' as const,
    };
    (service.importFromUrl as ReturnType<typeof vi.fn>).mockResolvedValueOnce(withDesc);

    const urlResult = await runtime.importSkill({
      type: 'url',
      url: 'https://example.com/SKILL.md',
    });
    expect(urlResult.content).toBe(
      'Skill "q4-helper" created successfully.\nDescription: Formats executive decision memos.',
    );
    expect(urlResult.state).toEqual({
      description: 'Formats executive decision memos.',
      name: 'q4-helper',
      skillId: 's2',
      status: 'created',
      success: true,
    });
  });

  it('does not refresh when the import throws', async () => {
    (service.importFromUrl as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('boom'));

    const result = await runtime.importSkill({ type: 'url', url: 'https://example.com/skill' });

    expect(result.success).toBe(false);
    expect(service.onSkillImported).not.toHaveBeenCalled();
  });
});
