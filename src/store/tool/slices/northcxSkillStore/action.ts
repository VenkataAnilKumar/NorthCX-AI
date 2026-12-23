import { getNorthCXSkillProviderById } from '@northcx/const';
import { produce } from 'immer';

import {
  cacheScope,
  createReplicaSlice,
  linkReplicaEntity,
  recordLens,
  type ReplicaLens,
  type ReplicaSyncResult,
} from '@/libs/replica';
import { toolsClient } from '@/libs/trpc/client';
import { type StoreSetter } from '@/store/types';
import { useUserStore } from '@/store/user';
import { authSelectors } from '@/store/user/selectors';
import { isSkillConnectionError } from '@/types/skillConnectionError';
import { type ConnectorActionError, toConnectorActionError } from '@/utils/connectorActionError';
import { setNamespace } from '@/utils/storeDebug';

import { type ToolStore } from '../../store';
import { type NorthCXSkillStoreState } from './initialState';
import {
  createNorthCXSkillLocalIntent,
  mapProviderTools,
  mergeNorthCXSkillServers,
  NORTHCX_SKILL_SERVERS_KEY,
  type NorthCXSkillLocalIntent,
  northcxSkillProviderToolsResource,
  northcxSkillServersEntity,
  northcxSkillServersResource,
  toConnectionReference,
  toReferencedByWorkspaceIds,
} from './projection';
import {
  type CallNorthCXSkillToolParams,
  type CallNorthCXSkillToolResult,
  type NorthCXSkillServer,
  type NorthCXSkillTool,
} from './types';
import { NorthCXSkillStatus } from './types';

const n = setNamespace('northcxSkillStore');

/**
 * NorthCX Skill Store Actions
 */

/** The connections list is one entry, so every sync shares these params. */
const SERVERS_PARAMS = {} as Record<string, never>;

/**
 * The connections list keeps its long-standing flat `northcxSkillServers` field
 * as the replica view, so every selector reads what it did. `undefined` means
 * "not loaded yet": the engine only hydrates an empty slot, so an empty-array
 * default would read as a real value and block the persisted row.
 */
const serversLens: ReplicaLens<ToolStore, NorthCXSkillServer[]> = {
  clear: () => ({ northcxSkillServers: undefined }),
  get: (state) => state.northcxSkillServers,
  keys: (state) => (state.northcxSkillServers ? [NORTHCX_SKILL_SERVERS_KEY] : []),
  set: (_state, _key, data) => ({ northcxSkillServers: data }),
};

/** The connections sync, plus the `mutate` alias the skills surfaces call. */
export interface NorthCXSkillConnectionsSyncResult extends ReplicaSyncResult {
  /**
   * Nothing has been painted yet (no persisted row, no response) and a sync is
   * in flight. This is the `isLoading` the callers gated on before the replica
   * — it must stay on the public surface: a caller that reads "un-loaded" as
   * "empty" would flash a false state on a cold start (see `ToolAuthAlert`).
   */
  isLoading: boolean;
  /** Alias of `revalidate`, kept for the existing "reload skills" control. */
  mutate: () => Promise<unknown>;
}

type Setter = StoreSetter<ToolStore>;
export const createNorthCXSkillStoreSlice = (set: Setter, get: () => ToolStore, _api?: unknown) =>
  new NorthCXSkillStoreActionImpl(set, get, _api);

export class NorthCXSkillStoreActionImpl {
  readonly #get: () => ToolStore;
  #intent = createNorthCXSkillLocalIntent();
  #intentScope?: string;
  /**
   * One provider's tool catalog, keyed by provider id — the replica view the
   * skill detail surfaces render from.
   */
  readonly #providerTools;
  /**
   * The user's connected providers — a `local-replica` list, so the
   * persisted row paints before the network answers and a connect / revoke shows
   * on the row at once.
   */
  readonly #servers;
  /** Entity handle so per-provider changes reach every place holding the row. */
  readonly #server;
  readonly #set: Setter;

  constructor(set: Setter, get: () => ToolStore, _api?: unknown) {
    void _api;
    this.#set = set;
    this.#get = get;
    this.#servers = createReplicaSlice(northcxSkillServersResource, {
      actionPrefix: 'northcxSkillServers',
      entity: northcxSkillServersEntity,
      fetcher: () => this.#fetchServers(),
      get,
      // A list response replaces the whole value; merge local intent the
      // response predates so an in-flight sync cannot drop a just-connected
      // provider or resurrect a just-revoked one. The confirmed value is passed
      // in too, so a response without a tool catalog keeps the tools the row
      // already holds (see `mergeNorthCXSkillServers`).
      merge: (incoming, confirmed) =>
        mergeNorthCXSkillServers(incoming, this.#localIntent(), confirmed),
      set,
      stateKey: 'northcxSkillServersReplica',
      view: serversLens,
    });
    this.#server = linkReplicaEntity<NorthCXSkillServer>([this.#servers]);
    this.#providerTools = createReplicaSlice(northcxSkillProviderToolsResource, {
      actionPrefix: 'northcxSkillProviderTools',
      fetcher: async (provider) => {
        const response = await toolsClient.market.connectListTools.query({ provider });
        return mapProviderTools(response.tools);
      },
      get,
      set,
      stateKey: 'northcxSkillToolsReplica',
      view: recordLens<ToolStore, NorthCXSkillTool[]>('northcxSkillToolsMap'),
    });
  }

  callNorthCXSkillTool = async (
    params: CallNorthCXSkillToolParams,
  ): Promise<CallNorthCXSkillToolResult> => {
    const { agentId, provider, toolName, args, topicId } = params;
    const toolId = `${provider}:${toolName}`;

    this.#set(
      produce((draft: NorthCXSkillStoreState) => {
        draft.northcxSkillExecutingToolIds.add(toolId);
      }),
      false,
      n('callNorthCXSkillTool/start'),
    );

    try {
      const response = await toolsClient.market.connectCallTool.mutate({
        agentId,
        args,
        provider,
        toolName,
        topicId,
      });

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillExecutingToolIds.delete(toolId);
        }),
        false,
        n('callNorthCXSkillTool/success'),
      );

      if (response.success === false) {
        const responseError = (response as any).error;
        let dataMessage: string | undefined;

        if (typeof response.data === 'string') {
          dataMessage = response.data;
        } else if (response.data !== undefined && response.data !== null) {
          dataMessage = JSON.stringify(response.data);
        }

        return {
          data: response.data,
          error: responseError?.message || dataMessage || 'NorthCX Skill call failed',
          errorCode: responseError?.code,
          success: false,
        };
      }

      return { data: response.data, success: true };
    } catch (error) {
      console.error('[NorthCXSkill] Failed to call tool:', error);

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillExecutingToolIds.delete(toolId);
        }),
        false,
        n('callNorthCXSkillTool/error'),
      );

      const errorMessage = error instanceof Error ? error.message : String(error);

      // The server flags a missing / expired connection as PRECONDITION_FAILED plus a
      // discriminator in errorData; its message is human text, never the code.
      if (isSkillConnectionError(error)) {
        return {
          error: errorMessage,
          errorCode: 'NOT_CONNECTED',
          success: false,
        };
      }

      return {
        error: errorMessage,
        success: false,
      };
    }
  };

  checkNorthCXSkillStatus = async (provider: string): Promise<NorthCXSkillServer | undefined> => {
    this.#set(
      produce((draft: NorthCXSkillStoreState) => {
        draft.northcxSkillLoadingIds.add(provider);
      }),
      false,
      n('checkNorthCXSkillStatus/start'),
    );

    try {
      const response = await toolsClient.market.connectGetStatus.query({ provider });
      // Get provider config from local definition for correct display name
      const providerConfig = getNorthCXSkillProviderById(provider);

      const server: NorthCXSkillServer = {
        cachedAt: Date.now(),
        icon: response.icon,
        identifier: provider,
        isConnected: response.connected,
        // Use local config label (e.g., "Linear") instead of API's providerName
        name: providerConfig?.label || provider,
        providerUsername: response.connection?.providerUsername,
        reference: toConnectionReference(response.connection),
        referencedByWorkspaceIds: toReferencedByWorkspaceIds(response.connection),
        scopes: response.connection?.scopes,
        status: response.connected
          ? NorthCXSkillStatus.CONNECTED
          : NorthCXSkillStatus.NOT_CONNECTED,
        tokenExpiresAt: response.connection?.tokenExpiresAt,
      };

      this.#upsertServer(server);

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillLoadingIds.delete(provider);
        }),
        false,
        n('checkNorthCXSkillStatus/success'),
      );

      if (server.isConnected) {
        this.#get().refreshNorthCXSkillTools(provider);
      }

      return server;
    } catch (error) {
      console.error('[NorthCXSkill] Failed to check status:', error);

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillLoadingIds.delete(provider);
        }),
        false,
        n('checkNorthCXSkillStatus/error'),
      );

      return undefined;
    }
  };

  getNorthCXSkillAuthorizeUrl = async (
    provider: string,
    options?: { redirectUri?: string; scopes?: string[] },
  ): Promise<{ authorizeUrl: string; code: string; expiresIn: number }> => {
    const response = await toolsClient.market.connectGetAuthorizeUrl.query({
      provider,
      redirectUri: options?.redirectUri,
      scopes: options?.scopes,
    });

    return {
      authorizeUrl: response.authorizeUrl,
      code: response.code,
      expiresIn: response.expiresIn,
    };
  };

  internal_updateNorthCXSkillServer = (
    provider: string,
    update: Partial<NorthCXSkillServer>,
  ): void => {
    this.#server.update(provider, (server) => ({ ...server, ...update }));
  };

  refreshNorthCXSkillToken = async (provider: string): Promise<boolean> => {
    try {
      const response = await toolsClient.market.connectRefresh.mutate({ provider });

      if (response.refreshed) {
        this.#get().internal_updateNorthCXSkillServer(provider, {
          status: NorthCXSkillStatus.CONNECTED,
          tokenExpiresAt: response.connection?.tokenExpiresAt,
        });
      }

      return response.refreshed;
    } catch (error) {
      console.error('[NorthCXSkill] Failed to refresh token:', error);
      return false;
    }
  };

  refreshNorthCXSkillTools = async (provider: string): Promise<void> => {
    try {
      const response = await toolsClient.market.connectListTools.query({ provider });

      this.#server.update(provider, (server) => ({
        ...server,
        tools: response.tools as NorthCXSkillTool[],
      }));
    } catch (error) {
      console.error('[NorthCXSkill] Failed to refresh tools:', error);
    }
  };

  revokeNorthCXSkill = async (provider: string): Promise<void> => {
    const scope = cacheScope.get();
    this.#set(
      produce((draft: NorthCXSkillStoreState) => {
        draft.northcxSkillLoadingIds.add(provider);
        delete draft.northcxSkillErrors[provider];
      }),
      false,
      n('revokeNorthCXSkill/start'),
    );

    try {
      await toolsClient.market.connectRevoke.mutate({ provider });

      // Drop the row locally, and keep a list response that was already in
      // flight from bringing the revoked provider back.
      const intent = this.#localIntent();
      intent.added.delete(provider);
      intent.removed.add(provider);
      this.#server.remove(provider);

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillLoadingIds.delete(provider);
        }),
        false,
        n('revokeNorthCXSkill/success'),
      );
    } catch (error) {
      console.error('[NorthCXSkill] Failed to revoke:', error);

      this.#set(
        produce((draft: NorthCXSkillStoreState) => {
          draft.northcxSkillLoadingIds.delete(provider);
          // Kept on the row, so the failure stays visible after any toast is gone.
          if (cacheScope.get() === scope)
            draft.northcxSkillErrors[provider] = {
              ...toConnectorActionError('remove', error),
              scope,
            };
        }),
        false,
        n('revokeNorthCXSkill/error'),
      );
    }
  };

  /** Record (or clear, with `undefined`) the last failed write of a provider row. */
  setNorthCXSkillError = (provider: string, error: ConnectorActionError | undefined): void => {
    if (!error && !this.#get().northcxSkillErrors[provider]) return;

    this.#set(
      produce((draft: NorthCXSkillStoreState) => {
        if (error) draft.northcxSkillErrors[provider] = { ...error, scope: cacheScope.get() };
        else delete draft.northcxSkillErrors[provider];
      }),
      false,
      n('setNorthCXSkillError'),
    );
  };

  /**
   * Fetch orchestration only; read the tools through `northcxSkillToolsMap`.
   * One replica entry per provider, so switching providers paints the cached
   * tools and the network only confirms.
   */
  useFetchProviderTools = (provider: string | undefined): ReplicaSyncResult =>
    this.#providerTools.useSync(provider ?? null, { revalidateOnFocus: false });

  /**
   * Fetch orchestration only; read the list through `northcxSkillSelectors`.
   * The persisted row paints the first frame, and a connect / revoke is folded
   * into the same replica entry the surfaces already read.
   */
  useFetchNorthCXSkillConnections = (enabled: boolean): NorthCXSkillConnectionsSyncResult => {
    const isSignedIn = useUserStore(authSelectors.isLogin);

    const sync = this.#servers.useSync(SERVERS_PARAMS, {
      enabled: enabled && isSignedIn,
      onSuccess: (servers) => {
        // The connections response carries no tools; fill each connected
        // provider's catalog so the agent tool list can resolve them.
        for (const server of servers) {
          this.#get().refreshNorthCXSkillTools(server.identifier);
        }
      },
      revalidateOnFocus: false,
    });

    // `isLoading` in the pre-replica sense: the list has not been painted yet
    // (neither the persisted row nor a response) and a sync is in flight. It is
    // read through the view instead of `isHydrated`, because hydration resolves
    // just after mount even when there is nothing stored — gating on it would
    // re-open the cold-start false state this flag exists to prevent.
    const isLoading = this.#get().northcxSkillServers === undefined && sync.isValidating;

    return { ...sync, isLoading, mutate: sync.revalidate };
  };

  /**
   * Local intent of the active identity. Kept per scope: the intent is about
   * this user's unsynced writes, so a workspace / user switch starts clean
   * rather than carrying the previous identity's pending rows over.
   */
  #localIntent = (): NorthCXSkillLocalIntent => {
    const scope = cacheScope.get();
    if (scope !== this.#intentScope) {
      this.#intentScope = scope;
      this.#intent = createNorthCXSkillLocalIntent();
    }
    return this.#intent;
  };

  /** Replace the row in place (by identifier) or append the new one. */
  #upsertServer = (server: NorthCXSkillServer): void => {
    // The two intents are mutually exclusive per provider: a fresh write
    // supersedes a pending revoke, so a re-connect inside the race window is
    // never hidden by the previous revoke.
    const intent = this.#localIntent();
    intent.removed.delete(server.identifier);
    // The row survives a list response that was already in flight when it was
    // written (see `mergeNorthCXSkillServers`).
    intent.added.set(server.identifier, server);
    this.#servers.update(NORTHCX_SKILL_SERVERS_KEY, (servers) => {
      const list = servers ?? [];
      const index = list.findIndex((s) => s.identifier === server.identifier);
      if (index < 0) return [...list, server];
      return list.map((s, i) => (i === index ? { ...s, ...server } : s));
    });
  };

  /** The user's connected providers (`connectListConnections`). */
  #fetchServers = async (): Promise<NorthCXSkillServer[]> => {
    const response = await toolsClient.market.connectListConnections.query();

    return response.connections.map((conn: any) => {
      // Get provider config from local definition for correct display name
      const providerConfig = getNorthCXSkillProviderById(conn.providerId);
      return {
        cachedAt: Date.now(),
        icon: conn.icon,
        identifier: conn.providerId,
        isConnected: true,
        // Use local config label (e.g., "Linear") instead of API's providerName (which is user's name on that service)
        name: providerConfig?.label || conn.providerId,
        providerUsername: conn.providerUsername,
        reference: toConnectionReference(conn),
        referencedByWorkspaceIds: toReferencedByWorkspaceIds(conn),
        scopes: conn.scopes,
        status: NorthCXSkillStatus.CONNECTED,
        tokenExpiresAt: conn.tokenExpiresAt,
      };
    });
  };
}

export type NorthCXSkillStoreAction = Pick<
  NorthCXSkillStoreActionImpl,
  keyof NorthCXSkillStoreActionImpl
>;
