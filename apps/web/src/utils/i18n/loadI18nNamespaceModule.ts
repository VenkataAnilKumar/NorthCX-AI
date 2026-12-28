/** The texts of one area of the app, e.g. `chat`. */
export const loadI18nNamespaceModule = async (ns: string) => {
  // A variable import of the directory also bundles sibling tests in Next.js.
  // The resource catalogue contains only registered translation namespaces.
  const { default: resources } = await import('@/locales/default');
  if (!Object.hasOwn(resources, ns)) throw new Error(`Missing default namespace: ${ns}`);

  return { default: resources[ns as keyof typeof resources] };
};
