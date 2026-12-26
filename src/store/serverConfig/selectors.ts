import { type ServerConfigStore } from './store';

export const featureFlagsSelectors = (s: ServerConfigStore) => s.featureFlags;

const EMPTY_PROVIDERS: string[] = [];

/** A computer can connect only through a device gateway, a service of its own. */
const devicesAvailable = (s: ServerConfigStore) => s.serverConfig.deviceGatewayConfigured === true;

export const serverConfigSelectors = {
  agentIdentityProviders: (s: ServerConfigStore) =>
    s.serverConfig.agentIdentityProviders ?? EMPTY_PROVIDERS,
  devicesAvailable,
  /** An assistant can work somewhere other than this server: on a device or in our own sandbox. */
  environmentsAvailable: (s: ServerConfigStore) =>
    devicesAvailable(s) || s.serverConfig.enableSandbox === true,
  disableEmailPassword: (s: ServerConfigStore) => s.serverConfig.disableEmailPassword || false,
  enableBusinessFeatures: (s: ServerConfigStore) => s.serverConfig.enableBusinessFeatures || false,
  enableEmailVerification: (s: ServerConfigStore) =>
    s.serverConfig.enableEmailVerification || false,
  enableComposio: (s: ServerConfigStore) => s.serverConfig.enableComposio || false,
  enableChannels: (s: ServerConfigStore) => s.featureFlags.enableChannels === true,
  /** Runtime flag `managed_cloud_device`: the entry that creates a managed cloud device. */
  enableManagedCloudDevice: (s: ServerConfigStore) =>
    s.featureFlags.enableManagedCloudDevice === true,
  enableGatewayMode: (s: ServerConfigStore) => s.serverConfig.enableGatewayMode || false,
  enableTopicPreview: (s: ServerConfigStore) => s.featureFlags.enableTopicPreview === true,
  enableMagicLink: (s: ServerConfigStore) => s.serverConfig.enableMagicLink || false,
  /** Runtime flag `mcp_apps`: MCP Apps views in the conversation. */
  enableMcpApps: (s: ServerConfigStore) => s.featureFlags.enableMcpApps === true,
  enableWebhook: (s: ServerConfigStore) => s.featureFlags.enableWebhook === true,
  enableAgentKnowledgeSpace: (s: ServerConfigStore) =>
    s.featureFlags.enableAgentKnowledgeSpace === true,
  enableWorkspacePageCollab: (s: ServerConfigStore) =>
    s.serverConfig.enableWorkspacePageCollab || false,
  enableUploadFileToServer: (s: ServerConfigStore) => s.serverConfig.enableUploadFileToServer,
  enableMultimodalUnderstanding: (s: ServerConfigStore) =>
    s.serverConfig.enableMultimodalUnderstanding || false,
  enabledTelemetryChat: (s: ServerConfigStore) => s.serverConfig.telemetry.langfuse || false,
  isMobile: (s: ServerConfigStore) => s.isMobile || false,
  oAuthSSOProviders: (s: ServerConfigStore) => s.serverConfig.oAuthSSOProviders,
  oidcIssuer: (s: ServerConfigStore) => s.serverConfig.oidcIssuer,
  enableSandbox: (s: ServerConfigStore) => s.serverConfig.enableSandbox === true,
  multimodalUnderstanding: (s: ServerConfigStore) => s.serverConfig.multimodalUnderstanding,
};
