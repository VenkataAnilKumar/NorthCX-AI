import { createReplicaState, type ReplicaState } from '@/libs/replica';
import { type ScopedConnectorActionError } from '@/utils/connectorActionError';

import { type NorthCXSkillServer, type NorthCXSkillTool } from './types';

/**
 * NorthCX Skill Store state interface
 *
 * NOTE: connection states and tool data are a local-first copy of the Market
 * API — the replica persists them and the network only confirms.
 */
export interface NorthCXSkillStoreState {
  /**
   * Last failed connect / disconnect per provider id, so the settings row can
   * show why it failed in place (local UI state; never persisted).
   */
  northcxSkillErrors: Record<string, ScopedConnectorActionError>;
  /** Set of executing tool call IDs */
  northcxSkillExecutingToolIds: Set<string>;
  /** Set of loading Provider IDs */
  northcxSkillLoadingIds: Set<string>;
  /**
   * The connected providers of the active scope — the view of the
   * `northcxSkillServers` replica. `undefined` until the persisted row hydrates
   * or the first network response lands, so an un-loaded list never reads as an
   * empty one (and the empty default never blocks hydration).
   */
  northcxSkillServers?: NorthCXSkillServer[];
  /** Replica bookkeeping of `northcxSkillServers`. */
  northcxSkillServersReplica: ReplicaState<NorthCXSkillServer[]>;
  /** Replica view of the provider tool catalogs, one entry per provider id. */
  northcxSkillToolsMap: Record<string, NorthCXSkillTool[]>;
  /** Replica bookkeeping of `northcxSkillToolsMap`. */
  northcxSkillToolsReplica: ReplicaState<NorthCXSkillTool[]>;
}

/**
 * NorthCX Skill Store initial state
 */
export const initialNorthCXSkillStoreState: NorthCXSkillStoreState = {
  northcxSkillErrors: {},
  northcxSkillExecutingToolIds: new Set(),
  northcxSkillLoadingIds: new Set(),
  // Absent until the persisted row hydrates or the first network response lands.
  northcxSkillServers: undefined,
  northcxSkillServersReplica: createReplicaState(),
  northcxSkillToolsMap: {},
  northcxSkillToolsReplica: createReplicaState(),
};
