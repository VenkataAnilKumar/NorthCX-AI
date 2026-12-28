type NamespaceModule = { default: Record<string, unknown> };

// Use import.meta.glob so Vite can statically analyze and avoid CJS/dynamic import issues.
// Platform variants are resolved from their canonical file; exposing them as
// separate namespace keys creates duplicate, unreachable dynamic entries.
// Patterns are file-relative (not root-absolute) so the map stays correct no
// matter which app's vite root builds this module (repo root, apps/workbench).
const loaders = import.meta.glob([
  '../../../../../packages/locales/src/default/*.ts',
  '!../../../../../packages/locales/src/default/*.test.ts',
  '!../../../../../packages/locales/src/default/*.vite.ts',
  '!../../../../../packages/locales/src/default/index.ts',
]) as Record<string, () => Promise<NamespaceModule>>;

export const loadI18nNamespaceModule = async (ns: string): Promise<NamespaceModule> => {
  const load = loaders[`../../../../../packages/locales/src/default/${ns}.ts`];
  if (!load) throw new Error(`Missing default namespace: ${ns}`);
  return load();
};
