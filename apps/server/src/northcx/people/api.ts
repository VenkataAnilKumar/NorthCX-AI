import type {
  AgentServer,
  NorthCXAccessKey,
  NorthCXAccessKeyInput,
  NorthCXNewAccessKey,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** What the agent server offers the people tab. */
export class PeopleApi extends NorthCXClient {
  /** Newest first, with those that no longer work. */
  accessKeys = async (): Promise<NorthCXAccessKey[]> => {
    const [{ keys }, { keyId }] = await Promise.all([
      this.request<AgentServer.AccessKeyList>('/v1/keys'),
      this.me(),
    ]);
    return keys.map((key) => ({ ...key, mine: key.id === keyId }));
  };

  createAccessKey = async (input: NorthCXAccessKeyInput): Promise<NorthCXNewAccessKey> => {
    const { id, key, name } = await this.request<AgentServer.NewAccessKey>(
      '/v1/keys',
      input satisfies AgentServer.KeyBody,
    );
    return { id, name, secret: key };
  };

  /** It stops working at once and cannot be brought back. NorthCX refuses to remove the last admin key. */
  removeAccessKey = async (id: string) => {
    await this.request(`/v1/keys/${encodeURIComponent(id)}/revoke`, {});
  };
}
