import type {
  TrashCountByType,
  TrashItem,
  TrashResourceType,
  TrashVisibility,
} from '@northcx/types';

import { createReplicaState, type ReplicaPagedData, type ReplicaState } from '@/libs/replica';

/** One recycle-bin view's page: the generic local-first paged view. */
export type TrashListData = ReplicaPagedData<TrashItem, string>;

export interface TrashState {
  /** Type filter the recycle-bin page is currently showing (`undefined` = everything). */
  activeType?: TrashResourceType;
  /** Side of a workspace bin last shown (`undefined` = the public side; ignored in personal). */
  activeVisibility?: TrashVisibility;
  /** Registry ids with an in-flight restore / purge — drives per-row spinners. */
  loadingIds: string[];
  /** Per-type counts per side (`trashCountMap[trashCountKey(filter)]`). */
  trashCountMap: Record<string, TrashCountByType>;
  /** Local-first bookkeeping for `trashCountMap`. */
  trashCountReplica: ReplicaState<TrashCountByType>;
  /** Recycle-bin rows per view (`trashListMap[trashListKey(filter)]`). */
  trashListMap: Record<string, TrashListData>;
  /** Local-first bookkeeping for `trashListMap`. */
  trashListReplica: ReplicaState<TrashListData>;
}

export const initialState: TrashState = {
  activeType: undefined,
  activeVisibility: undefined,
  loadingIds: [],
  trashCountMap: {},
  trashCountReplica: createReplicaState(),
  trashListMap: {},
  trashListReplica: createReplicaState(),
};
