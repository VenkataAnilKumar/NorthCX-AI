import { describe, expect, it } from 'vitest';

import { loadI18nNamespaceModule } from './loadI18nNamespaceModule.client';

describe('workbench model runtime texts', () => {
  it('loads the error messages', async () => {
    const module = await loadI18nNamespaceModule('modelRuntime');

    expect(module.default.ModelEmptyCompletion).toEqual(expect.any(String));
  });
});
