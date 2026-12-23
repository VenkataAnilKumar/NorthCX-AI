import { describe, expect, it, vi } from 'vitest';

import { NorthCXTypeSafeAI } from './providers/typesafe';
import { providerRuntimeMap } from './runtimeMap';

vi.mock('./providers/northcx', () => ({
  NorthCXAI: class NorthCXAI {},
}));

describe('providerRuntimeMap', () => {
  it('routes the TypeSafe provider through its decision runtime', () => {
    expect(providerRuntimeMap.typesafe).toBe(NorthCXTypeSafeAI);
  });
});
