type ServerNamespace = 'auth' | 'metadata';
type NamespaceModule = { default: Record<string, string> };

// Only the SPA HTML shells need texts on the server. A templated import through the `@` alias
// survives the server bundle unresolved and fails at runtime, so the files are globbed instead.
const loaders = import.meta.glob<NamespaceModule>([
  '../../../../../packages/locales/src/default/auth.ts',
  '../../../../../packages/locales/src/default/metadata.ts',
]);

export const translation = async (ns: ServerNamespace) => {
  const { default: texts } =
    await loaders[`../../../../../packages/locales/src/default/${ns}.ts`]();

  return {
    t: (key: string, options: Record<string, string> = {}) =>
      Object.entries(options).reduce(
        (text, [name, value]) => text.replace(`{{${name}}}`, value),
        texts[key] ?? key,
      ),
  };
};
