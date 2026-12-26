import {
  CLI_CONNECTORS,
  getConnectorCatalog,
  getConnectorCategory,
  OFFICIAL_MCP_SERVERS,
} from '@northcx/const';
import { describe, expect, it } from 'vitest';

import {
  buildMarketplaceApps,
  getAppFacts,
  getInlineConnectTool,
  hasAppConnection,
  isAppCategory,
} from './catalog';

const inputs = {
  isToolConnected: () => false,
  integrationConnected: () => false,
  tools: getConnectorCatalog({ composio: true, northcx: true }),
};

describe('marketplace apps', () => {
  it.each(['github', 'linear'])('counts a %s integration independently of tool OAuth', (id) => {
    const app = buildMarketplaceApps({
      ...inputs,
      integrationConnected: (provider) => provider === id,
    }).find((app) => app.id === id)!;
    expect(app.toolConnected).toBe(false);
    expect(hasAppConnection(app)).toBe(true);
  });

  it('chooses the connect action by provider availability', () => {
    const apps = buildMarketplaceApps(inputs);
    const byId = (id: string) => apps.find((app) => app.id === id)!;
    expect(getInlineConnectTool(byId('google-docs'), true)?.type).toBe('composio');
    expect(getInlineConnectTool(byId('posthog'), true)?.type).toBe('northcx');
    expect(getInlineConnectTool(byId('slack'), true)?.type).toBe('composio');
    expect(getInlineConnectTool(byId('whatsapp'), true)?.type).toBe('composio');
    expect(getInlineConnectTool(byId('github'), false)).toBeUndefined();
    expect(
      getInlineConnectTool({ ...byId('google-docs'), toolConnected: true }, true),
    ).toBeUndefined();
  });

  it('lists official MCP servers without replacing a NorthCX or Composio app', () => {
    const notion = { ...OFFICIAL_MCP_SERVERS[0], identifier: 'notion', label: 'Notion MCP' };
    const apps = buildMarketplaceApps({
      ...inputs,
      isOfficialMcpConnected: (id) => id === 'sentry',
      officialMcpServers: [...OFFICIAL_MCP_SERVERS, notion],
    });
    const notionApps = apps.filter((app) => app.id === 'notion');
    expect(notionApps).toHaveLength(1);
    expect(notionApps[0].tool).toBeDefined();
    expect(notionApps[0].officialMcp).toBeUndefined();
    const sentry = apps.find((app) => app.id === 'sentry')!;
    expect(sentry).toMatchObject({ category: 'coding', toolConnected: true });
    expect(sentry.tool).toBeUndefined();
    expect(hasAppConnection(sentry)).toBe(true);
    expect(getInlineConnectTool(sentry, true)).toBeUndefined();
  });

  it('lists Feishu once, as a CLI connector connected by its own flow', () => {
    const build = (connected: boolean) =>
      buildMarketplaceApps({
        ...inputs,
        cliConnectors: CLI_CONNECTORS,
        isCliConnectorConnected: (id) => connected && id === 'feishu',
        officialMcpServers: OFFICIAL_MCP_SERVERS,
      }).filter((app) => app.id === 'feishu');

    const [feishu] = build(false);
    expect(build(false)).toHaveLength(1);
    expect(feishu).toMatchObject({
      category: 'productivity',
      cliConnector: { identifier: 'feishu' },
      name: 'Feishu',
      toolConnected: false,
    });
    expect(feishu.tool).toBeUndefined();
    expect(feishu.officialMcp).toBeUndefined();
    expect(hasAppConnection(feishu)).toBe(false);
    // Its `+` opens the app page and its own connect flow, not a tool OAuth.
    expect(getInlineConnectTool(feishu, true)).toBeUndefined();
    expect(hasAppConnection(build(true)[0])).toBe(true);
  });

  it('keeps official MCP identifiers unique and clear of the existing catalogs', () => {
    const ids = OFFICIAL_MCP_SERVERS.map((server) => server.identifier);
    const taken = new Set(
      getConnectorCatalog({ composio: true, northcx: true }).map((item) =>
        item.type === 'northcx' ? item.provider.id : item.serverType.identifier,
      ),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => taken.has(id))).toEqual([]);
    for (const server of OFFICIAL_MCP_SERVERS) expect(new URL(server.url).protocol).toBe('https:');
  });

  it('files every NorthCX and Composio app under a named category', () => {
    const uncategorized = getConnectorCatalog({ composio: true, northcx: true })
      .map((item) => (item.type === 'northcx' ? item.provider.id : item.serverType.identifier))
      .filter((id) => getConnectorCategory(id) === 'other');
    expect(uncategorized).toEqual([]);
  });
});

describe('getAppFacts', () => {
  it('names the vendor as developer and the integrator apart', () => {
    expect(
      getAppFacts({ id: 'notion', name: 'Notion', tool: { type: 'composio' } as any }),
    ).toEqual({ integrator: 'Composio', vendor: 'Notion', vendorUrl: 'https://www.notion.com' });
  });

  it('falls back to the integrator for an app without a known vendor', () => {
    expect(getAppFacts({ id: 'acme', name: 'Acme', tool: { type: 'northcx' } as any })).toEqual({
      vendor: 'NorthCX',
    });
  });

  it('names Feishu as the developer and NorthCX as the integrator of its CLI connector', () => {
    expect(getAppFacts({ cliConnector: CLI_CONNECTORS[0], id: 'feishu', name: 'Feishu' })).toEqual({
      integrator: 'NorthCX',
      vendor: 'Feishu',
      vendorUrl: 'https://www.feishu.cn',
    });
  });

  it('names a channel-only app by its vendor', () => {
    expect(getAppFacts({ id: 'telegram', name: 'Telegram' })).toEqual({
      vendor: 'Telegram',
      vendorUrl: 'https://telegram.org',
    });
  });
});

describe('isAppCategory', () => {
  it('accepts catalog categories only', () => {
    expect(isAppCategory('coding')).toBe(true);
    expect(isAppCategory('social')).toBe(false);
    expect(isAppCategory(null)).toBe(false);
  });
});
