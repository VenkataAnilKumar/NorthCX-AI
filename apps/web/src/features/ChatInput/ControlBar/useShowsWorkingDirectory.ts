import { isDesktop } from '@northcx/const';
import type { NorthCXAgentAgencyConfig } from '@northcx/types';

import { resolveExecutionTarget } from '@/helpers/executionTarget';
import { useIsGatewayModeEnabled } from '@/helpers/gatewayMode';
import { useEffectiveAgencyConfig } from '@/hooks/useEffectiveAgencyConfig';
import { useAgentStore } from '@/store/agent';
import { agentByIdSelectors } from '@/store/agent/selectors';

import { useTopicId } from '../hooks/useTopicId';

interface ResolveShowsWorkingDirectoryParams {
  /** The EFFECTIVE config — shared row merged with this member's device override. */
  agencyConfig: NorthCXAgentAgencyConfig | undefined;
  /** Heterogeneous agents always run inside a working directory. */
  alwaysShowWorkspace: boolean;
  /** See `ResolveExecutionTargetOptions.clientExecutionAvailable` (`isDesktop` in the UI). */
  clientExecutionAvailable: boolean;
  deviceRoutingAvailable: boolean;
  isHetero: boolean;
  /** See `UseEffectiveAgencyConfigResult.workspaceScoped`. */
  workspaceScoped: boolean;
}

/**
 * Whether the directory picker and git status sit next to the device switcher:
 * for a run on this machine or on a bound device. The cloud sandbox has no
 * directory to choose, and the web has no local filesystem.
 */
export const resolveShowsWorkingDirectory = ({
  agencyConfig,
  alwaysShowWorkspace,
  clientExecutionAvailable,
  deviceRoutingAvailable,
  isHetero,
  workspaceScoped,
}: ResolveShowsWorkingDirectoryParams): boolean => {
  const effectiveTarget = resolveExecutionTarget(agencyConfig, {
    clientExecutionAvailable,
    deviceRoutingAvailable,
    isHetero,
    workspaceScoped,
  });

  if (effectiveTarget === 'device' && !!agencyConfig?.boundDeviceId) return true;

  return clientExecutionAvailable && (alwaysShowWorkspace || effectiveTarget === 'local');
};

/**
 * {@link resolveShowsWorkingDirectory} for an agent, resolved from the EFFECTIVE
 * execution target (shared row + this member's per-user device override).
 *
 * Deliberately not `chatConfigByIdSelectors.getRuntimeModeById`: that store
 * selector only sees the workspace-shared row and treats every workspace agent
 * as workspace-scoped, so a member's "Local device" pick — which lives solely
 * in `agentDeviceOverrides` — never resolves to `local` there. The device chip
 * would say "Local device" while the directory picker stayed hidden.
 */
export const useShowsWorkingDirectory = (agentId: string, alwaysShowWorkspace = false): boolean => {
  const isHetero = useAgentStore(agentByIdSelectors.isAgentHeterogeneousById(agentId));
  const topicId = useTopicId();
  const { agencyConfig, workspaceScoped } = useEffectiveAgencyConfig(agentId, { topicId });
  const deviceRoutingAvailable = useIsGatewayModeEnabled(agentId);

  return resolveShowsWorkingDirectory({
    agencyConfig,
    alwaysShowWorkspace,
    clientExecutionAvailable: isDesktop,
    deviceRoutingAvailable,
    isHetero,
    workspaceScoped,
  });
};
