type NamespaceModule = { default: Record<string, unknown> };

// SSR renders only the namespaces listed in `shareNamespaces`; the generic loader would
// register every namespace as a worker chunk.
const loaders = import.meta.glob([
  '../../../../packages/locales/src/default/chat.ts',
  '../../../../packages/locales/src/default/error.ts',
  '../../../../packages/locales/src/default/pageShare.ts',
]) as Record<string, () => Promise<NamespaceModule>>;

export const loadI18nNamespaceModule = async (ns: string): Promise<NamespaceModule> => {
  const load = loaders[`../../../../packages/locales/src/default/${ns}.ts`];
  if (!load) throw new Error(`Namespace not bundled for SSR: ${ns}`);
  return load();
};
