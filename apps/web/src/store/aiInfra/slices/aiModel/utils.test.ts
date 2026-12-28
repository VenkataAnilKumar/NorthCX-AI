import { describe, expect, it } from 'vitest';

import { deduplicateRemoteModels } from './utils';

describe('deduplicateRemoteModels', () => {
  it('should keep the first ordinary model with a duplicate id', () => {
    const result = deduplicateRemoteModels([
      { id: 'koboldcpp', source: 'first' },
      { id: 'koboldcpp', source: 'second' },
      { id: 'other-model', source: 'only' },
    ]);

    expect(result).toEqual({
      duplicateIds: ['koboldcpp'],
      models: [
        { id: 'koboldcpp', source: 'first' },
        { id: 'other-model', source: 'only' },
      ],
      removedCount: 1,
    });
  });

  it('should keep the last auto-generated decision model with a duplicate id', () => {
    const result = deduplicateRemoteModels([
      { id: 'gpt-6-luna', source: 'base' },
      { id: 'gpt-6-luna:decision', source: 'provider' },
      { id: 'gpt-6-luna:decision', source: 'generated' },
    ]);

    expect(result.models).toEqual([
      { id: 'gpt-6-luna', source: 'base' },
      { id: 'gpt-6-luna:decision', source: 'generated' },
    ]);
    expect(result.duplicateIds).toEqual(['gpt-6-luna:decision']);
  });

  it('should count every removed entry while reporting each duplicate id once', () => {
    const result = deduplicateRemoteModels([
      { id: 'duplicate-model', value: 1 },
      { id: 'duplicate-model', value: 2 },
      { id: 'duplicate-model', value: 3 },
    ]);

    expect(result.duplicateIds).toEqual(['duplicate-model']);
    expect(result.models).toEqual([{ id: 'duplicate-model', value: 1 }]);
    expect(result.removedCount).toBe(2);
  });
});
