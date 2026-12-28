import type { NorthCXTool, NorthCXToolCustomPlugin } from '@northcx/types';

export type LegacyMigrationPlugin =
  | (Omit<NorthCXToolCustomPlugin, 'type'> & { type: 'customPlugin' })
  | (Omit<NorthCXToolCustomPlugin, 'type'> & { type: 'plugin' });

/** Narrow a confirmed installed-plugin row to the legacy MCP shapes the migration modal accepts. */
export const asLegacyMigrationPlugin = (
  plugin?: NorthCXTool,
): LegacyMigrationPlugin | undefined => {
  if (
    !plugin ||
    (plugin.type !== 'customPlugin' && plugin.type !== 'plugin') ||
    !plugin.customParams?.mcp
  )
    return undefined;

  return {
    ...plugin,
    customParams: plugin.customParams ?? undefined,
    manifest: plugin.manifest ?? undefined,
    type: plugin.type,
  };
};
