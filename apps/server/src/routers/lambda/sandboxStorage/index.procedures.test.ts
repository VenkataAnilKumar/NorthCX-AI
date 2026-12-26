// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { sandboxStorageRouter } from '.';

/**
 * Pins the router's public surface: every procedure path, its kind, and its
 * middleware chain length (which encodes the procedure builder and its input
 * parsers). Splitting the router across files must keep all three.
 */
describe('sandboxStorageRouter procedures', () => {
  const procedures = (sandboxStorageRouter as any)._def.procedures as Record<string, any>;

  it('exposes exactly the expected procedure paths', () => {
    expect(Object.keys(procedures).sort()).toEqual(expected().map(([name]) => name));
  });

  it.each(expected())('%s is a %s with %i middlewares', (name, type, middlewares) => {
    expect(procedures[name]._def.type).toBe(type);
    expect(procedures[name]._def.middlewares).toHaveLength(middlewares);
  });
});

function expected(): Array<
  [name: string, type: 'mutation' | 'query' | 'subscription', middlewares: number]
> {
  return [
    ['analyzeStorage', 'mutation', 14],
    ['createDirectory', 'mutation', 14],
    ['deleteFiles', 'mutation', 14],
    ['getDriveUsage', 'query', 12],
    ['getEntitlement', 'query', 11],
    ['getInstance', 'query', 14],
    ['getStorage', 'query', 13],
    ['listFiles', 'query', 14],
    ['prepareDownload', 'mutation', 14],
    ['preparePreview', 'mutation', 14],
    ['readFile', 'query', 14],
    ['refreshStorageUsage', 'mutation', 13],
    ['removeFile', 'mutation', 14],
    ['renameFile', 'mutation', 14],
    ['resolveSessionPlacement', 'query', 12],
    ['writeFile', 'mutation', 14],
  ];
}
