import type { HeterogeneousProviderConfig, MetaData, NorthCXAgentConfig } from '@northcx/types';
import type { PartialDeep } from 'type-fest';

// ==================== Service Interfaces ====================

/**
 * Interface for agent service operations
 * Can be implemented by client-side or server-side services
 */
export interface IAgentService {
  countAgents: (params?: { includeInbox?: boolean; keyword?: string }) => Promise<number>;
  createAgent: (params: { config: Record<string, unknown> }) => Promise<{
    agentId?: string;
  }>;
  duplicateAgent: (agentId: string, newTitle?: string) => Promise<{ agentId: string } | null>;
  getAgentConfigById: (agentId: string) => Promise<NorthCXAgentConfig | null>;
  queryAgents: (params: {
    includeInbox?: boolean;
    keyword?: string;
    limit?: number;
    offset?: number;
  }) => Promise<
    Array<{
      avatar?: string | null;
      backgroundColor?: string | null;
      description?: string | null;
      heteroType?: HeterogeneousProviderConfig['type'];
      id: string;
      name?: string | null;
      title?: string | null;
    }>
  >;
  removeAgent: (agentId: string) => Promise<unknown>;
}

/**
 * Required services for AgentManagerRuntime
 * Services must be injected for runtime-agnostic usage
 */
export interface AgentManagerRuntimeServices {
  /**
   * Agent service for CRUD operations
   */
  agentService: IAgentService;
}

// ==================== Agent CRUD Types ====================

export interface CreateAgentParams {
  avatar?: string;
  backgroundColor?: string;
  description?: string;
  model?: string;
  openingMessage?: string;
  openingQuestions?: string[];
  plugins?: string[];
  provider?: string;
  systemRole?: string;
  tags?: string[];
  title: string;
}

export interface CreateAgentState {
  agentId?: string;
  error?: string;
  sessionId?: string;
  success: boolean;
}

export interface UpdateAgentConfigParams {
  config?: PartialDeep<NorthCXAgentConfig>;
  meta?: Partial<MetaData>;
  togglePlugin?: {
    enabled?: boolean;
    pluginId: string;
  };
}

export interface UpdateAgentConfigState {
  config?: {
    newValues: Record<string, unknown>;
    previousValues: Record<string, unknown>;
    updatedFields: string[];
  };
  meta?: {
    newValues: Partial<MetaData>;
    previousValues: Partial<MetaData>;
    updatedFields: string[];
  };
  success: boolean;
  togglePlugin?: {
    enabled: boolean;
    pluginId: string;
  };
}

export interface DeleteAgentState {
  agentId: string;
  success: boolean;
}

// ==================== Search Types ====================

export interface SearchAgentParams {
  keyword?: string;
  limit?: number;
  /** Number of agents to skip, for paginating beyond the per-call limit */
  offset?: number;
}

export interface AgentSearchItem {
  avatar?: string;
  backgroundColor?: string;
  description?: string;
  /**
   * Heterogeneous agent runtime type (e.g. `claude-code`, `codex`), set only when
   * the agent delegates execution to an external CLI/device runtime. Absent for
   * normal model-runtime agents.
   */
  heteroType?: HeterogeneousProviderConfig['type'];
  id: string;
  /** User-facing display name; `title` is the agent's role */
  name?: string;
  title?: string;
}

export interface SearchAgentState {
  agents: AgentSearchItem[];
  /** Whether more workspace agents exist beyond the returned page */
  hasMore?: boolean;
  keyword?: string;
  /** The offset used for this page of workspace agents */
  offset?: number;
  /** Real total of matching agents (not just the returned page) */
  totalCount: number;
}

// ==================== Models Types ====================

export interface GetAvailableModelsParams {
  providerId?: string;
}

export interface AvailableModel {
  abilities?: {
    files?: boolean;
    functionCall?: boolean;
    reasoning?: boolean;
    vision?: boolean;
  };
  description?: string;
  id: string;
  name: string;
}

export interface AvailableProvider {
  id: string;
  models: AvailableModel[];
  name: string;
}

export interface GetAvailableModelsState {
  providers: AvailableProvider[];
}

// ==================== Prompt Types ====================

export interface UpdatePromptParams {
  prompt: string;
  streaming?: boolean;
}

export interface UpdatePromptState {
  newPrompt: string;
  previousPrompt?: string;
  success: boolean;
}

// ==================== Plugin/Tools Types ====================

export interface InstallPluginParams {
  identifier: string;
}

export interface InstallPluginState {
  awaitingApproval?: boolean;
  error?: string;
  installed: boolean;
  isComposio?: boolean;
  isNorthCXSkill?: boolean;
  pluginId: string;
  pluginName?: string;
  redirectUrl?: string;
  serverName?: string;
  serverStatus?: 'connected' | 'pending_auth' | 'error' | 'not_connected';
  success: boolean;
}
