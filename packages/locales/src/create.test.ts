import type { InitOptions } from 'i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { emit, init, loadNamespaces, on, storeOn, use } = vi.hoisted(() => ({
  emit: vi.fn(),
  init: vi.fn((_options: InitOptions) => Promise.resolve()),
  loadNamespaces: vi.fn(() => Promise.resolve()),
  on: vi.fn(),
  storeOn: vi.fn(),
  use: vi.fn(),
}));

vi.mock('i18next', () => {
  const instance: any = {
    emit,
    init,
    language: 'en-US',
    loadNamespaces,
    on,
    store: { on: storeOn },
    use: (...args: unknown[]) => {
      use(...args);
      return instance;
    },
  };
  return { default: instance };
});
vi.mock('i18next-resources-to-backend', () => ({ default: () => ({}) }));
vi.mock('react-i18next', () => ({ initReactI18next: {} }));

const { createI18nNext } = await import('./create');

describe('createI18nNext', () => {
  beforeEach(() => {
    init.mockClear();
    emit.mockClear();
    loadNamespaces.mockClear();
  });

  it('does not bind every consumer to the resource store', () => {
    createI18nNext().init();

    // `bindI18nStore: 'added'` re-renders every `useTranslation` consumer once per
    // lazily-loaded bundle — ~30 full-tree passes during boot.
    expect(init.mock.calls[0]![0].react).not.toHaveProperty('bindI18nStore');
  });

  it('starts loading the navigation shell namespaces right after init', async () => {
    await createI18nNext().init();
    await vi.waitFor(() => expect(loadNamespaces).toHaveBeenCalled());

    // The sidebars ask for these on mount; until they land they render raw keys.
    expect(loadNamespaces).toHaveBeenCalledWith(['notification', 'project', 'topic']);
  });

  it('does not redraw the screens after init', async () => {
    await createI18nNext().init();
    await new Promise((r) => setTimeout(r, 0));

    expect(emit).not.toHaveBeenCalled();
  });
});
