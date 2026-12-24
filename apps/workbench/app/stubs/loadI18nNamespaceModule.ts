type NamespaceModule = { default: Record<string, unknown> };

// SSR only ever renders the `verify` namespace (see workbenchNamespaces). The client build
// uses its own list (loadI18nNamespaceModule.client.ts).
const loaders = import.meta.glob(['../../../../packages/locales/src/default/verify.ts']) as Record<
  string,
  () => Promise<NamespaceModule>
>;

export const loadI18nNamespaceModule = async (ns: string): Promise<NamespaceModule> => {
  const load = loaders[`../../../../packages/locales/src/default/${ns}.ts`];
  if (!load) throw new Error(`Namespace not bundled for SSR: ${ns}`);
  return load();
};
