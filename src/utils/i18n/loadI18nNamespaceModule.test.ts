import { describe, expect, it } from 'vitest';

import { loadI18nNamespaceModule } from './loadI18nNamespaceModule';

describe('loadI18nNamespaceModule', () => {
  it('loads a namespace through the resource catalogue', async () => {
    expect((await loadI18nNamespaceModule('common')).default).toMatchObject({ cancel: 'Cancel' });
  });

  it.each(['index', 'toolTerminology.test'])(
    'does not expose the non-namespace module %s as a translation namespace',
    async (ns) => {
      await expect(loadI18nNamespaceModule(ns)).rejects.toThrow();
    },
  );
});
