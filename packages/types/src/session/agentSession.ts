import type { AgentItem, NorthCXAgentConfig } from '../agent';
import type { NewChatGroupAgent } from '../agentGroup';
import type { MetaData } from '../meta';

export const CHAT_GROUP_SESSION_ID_PREFIX = 'cg_' as const;

export const isChatGroupSessionId = (id?: string | null): id is string =>
  typeof id === 'string' && id.startsWith(CHAT_GROUP_SESSION_ID_PREFIX);

export enum NorthCXSessionType {
  Agent = 'agent',
  Group = 'group',
}

/**
 * Extended group member that includes both relation data and agent details
 */
export type GroupMemberWithAgent = NewChatGroupAgent & AgentItem;

/**
 * NorthCX Agent Session
 */
export interface NorthCXAgentSession {
  config: NorthCXAgentConfig;
  createdAt: Date;
  group?: string;
  id: string;
  /** Market agent identifier for published agents */
  marketIdentifier?: string;
  meta: MetaData;
  model: string;
  pinned?: boolean;
  tags?: string[];
  type: NorthCXSessionType.Agent;
  updatedAt: Date;
}

/**
 * Group chat (not confuse with session group)
 */
export interface NorthCXGroupSession {
  createdAt: Date;
  group?: string;
  id: string; // Start with CHAT_GROUP_SESSION_ID_PREFIX
  members?: GroupMemberWithAgent[];
  meta: MetaData;
  pinned?: boolean;
  tags?: string[];
  type: NorthCXSessionType.Group;
  updatedAt: Date;
}

export interface NorthCXAgentSettings {
  /**
   * Language model agent configuration
   */
  config: NorthCXAgentConfig;
  meta: MetaData;
}

// Union type for all session types
export type NorthCXSession = NorthCXAgentSession | NorthCXGroupSession;

export type NorthCXSessions = NorthCXSession[];
