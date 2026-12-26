/**
 * App categories shared by every connector catalog (Composio and official
 * MCP servers), in display order. Modeled on OpenBot's taxonomy, with
 * its oversized "productivity" split into productivity / communication / sales
 * and its "other" (mostly money apps) named finance.
 */
export const CONNECTOR_CATEGORIES = [
  'productivity',
  'communication',
  'documents',
  'sales',
  'coding',
  'data',
  'research',
  'design',
  'automation',
  'finance',
  'other',
] as const;

export type ConnectorCategory = (typeof CONNECTOR_CATEGORIES)[number];
