type NamespaceModule = { default: Record<string, unknown> };

// The workbench client graph only requests these namespaces (verify UI plus the
// builtin-tool render stack in the gated detail view). The i18n guard in
// vite.config.rr.mts scans the graph and fails the build when one is missing here.
const loaders = import.meta.glob([
  '../../../../packages/locales/src/default/chat.ts',
  '../../../../packages/locales/src/default/common.ts',
  '../../../../packages/locales/src/default/error.ts',
  '../../../../packages/locales/src/default/modelRuntime.ts',
  '../../../../packages/locales/src/default/plugin.ts',
  '../../../../packages/locales/src/default/tool.ts',
  '../../../../packages/locales/src/default/verify.ts',
]) as Record<string, () => Promise<NamespaceModule>>;

export const loadI18nNamespaceModule = async (ns: string): Promise<NamespaceModule> => {
  const load = loaders[`../../../../packages/locales/src/default/${ns}.ts`];
  if (!load)
    throw new Error(
      `Namespace not bundled for workbench client: ${ns} (add it to app/stubs/loadI18nNamespaceModule.client.ts)`,
    );
  return load();
};
