import { agentAvailability } from './agentAvailability';
import { agentDocumentIndex } from './agentDocumentIndex';
import { agentIdentity } from './agentIdentity';
import { agentRunContext } from './agentRunContext';
import { agentRunSlots } from './agentRunSlots';
import { agentSignal } from './agentSignal';
import { agentStats } from './agentStats';
import { agentToolResults } from './agentToolResults';
import { channelWatch } from './channelWatch';
import { connectorOAuth } from './connectorOAuth';
import { contextReplay } from './contextReplay';
import { deviceSystemInfo } from './deviceSystemInfo';
import { edgeConfig } from './edgeConfig';
import { ephemeralSandbox } from './ephemeralSandbox';
import { gitHubRefs } from './gitHubRefs';
import { heteroCallerTools } from './heteroCallerTools';
import { heteroControl } from './heteroControl';
import { heteroTraceLog } from './heteroTraceLog';
import { inboundWebhook } from './inboundWebhook';
import { linear } from './linear';
import { managedCredentialCommand, managedCredentialRun } from './managedCredentialCommand';
import { mcpDeviceRelay } from './mcpDeviceRelay';
import { pageCollab } from './pageCollab';
import { sandboxContext } from './sandboxContext';
import { skillIndex } from './skillIndex';
import { skillTools } from './skillTools';
import { steerQueue } from './steerQueue';
import { taskRunDelivery } from './taskRunDelivery';
import { threadStartFence } from './threadStartFence';
import { tweets } from './tweets';
import { workspaceRescan } from './workspaceRescan';

/** Business Redis API. Providers, keys and expiry policy stay inside each domain. */
export const redisService = {
  agentAvailability,
  agentDocumentIndex,
  agentIdentity,
  agentRunContext,
  agentRunSlots,
  agentToolResults,
  agentSignal,
  agentStats,
  channelWatch,
  connectorOAuth,
  contextReplay,
  deviceSystemInfo,
  edgeConfig,
  ephemeralSandbox,
  gitHubRefs,
  heteroCallerTools,
  heteroControl,
  heteroTraceLog,
  inboundWebhook,
  linear,
  managedCredentialCommand,
  managedCredentialRun,
  mcpDeviceRelay,
  pageCollab,
  sandboxContext,
  skillIndex,
  skillTools,
  steerQueue,
  taskRunDelivery,
  threadStartFence,
  tweets,
  workspaceRescan,
};
