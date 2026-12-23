import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ isAvailable: vi.fn() }));

vi.mock('@northcx/business-const', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  BRANDING_PROVIDER: 'northcx',
}));
vi.mock('@northcx/business-model-bank/model-config', () => ({
  isNorthCXModelAvailable: mocks.isAvailable,
}));
vi.mock('@northcx/business-model-runtime', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  resolveBusinessModelMapping: async (_provider: string, model: string) => ({
    resolvedModelId: model,
  }),
}));

const { withoutRetiredNorthCXMemoryModels } = await import('../extract/runtime');

describe('withoutRetiredNorthCXMemoryModels', () => {
  it('drops a memory model choice that names a retired NorthCX model', async () => {
    mocks.isAvailable.mockImplementation(async (model: string) => model !== 'retired-model');

    const result = await withoutRetiredNorthCXMemoryModels(
      {
        memoryAnalysisAgentConfig: { model: 'retired-model', provider: 'northcx' },
        userMemoryEmbedding: { model: 'embed-model', provider: 'northcx' },
      } as never,
      'user@example.com',
    );

    expect(result).toEqual({ userMemoryEmbedding: { model: 'embed-model', provider: 'northcx' } });
    expect(mocks.isAvailable).toHaveBeenCalledWith('retired-model', 'chat', {
      userEmail: 'user@example.com',
    });
  });

  it('keeps choices on other providers without checking them', async () => {
    mocks.isAvailable.mockReset();
    const systemAgent = {
      memoryAnalysisAgentConfig: { model: 'gone-from-openrouter', provider: 'openrouter' },
    };

    expect(await withoutRetiredNorthCXMemoryModels(systemAgent as never)).toBe(systemAgent);
    expect(mocks.isAvailable).not.toHaveBeenCalled();
  });
});
