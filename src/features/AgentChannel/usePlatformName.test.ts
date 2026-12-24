import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import agent from '@/locales/default/agent';

import { usePlatformName } from './usePlatformName';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) =>
      (agent as Record<string, string>)[key] ?? options?.defaultValue ?? key,
  }),
}));

describe('usePlatformName', () => {
  it('keeps the platform name where the texts have none', () => {
    const { result } = renderHook(() => usePlatformName());

    expect(result.current({ id: 'discord', name: 'Discord' })).toBe('Discord');
  });
});
