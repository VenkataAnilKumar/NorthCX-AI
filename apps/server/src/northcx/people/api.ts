import type { NorthCXAccessKey, NorthCXAccessKeyInput, NorthCXNewAccessKey } from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** What the agent server offers the people tab. */
export class PeopleApi extends NorthCXClient {
  private listKeys = async () =>
    (await this.request<{ keys: Omit<NorthCXAccessKey, 'mine'>[] }>('/v1/keys')).keys;

  /** Newest first, with those that no longer work. */
  accessKeys = async (): Promise<NorthCXAccessKey[]> => {
    const [keys, { keyId }] = await Promise.all([this.listKeys(), this.me()]);
    return keys.map((key) => ({ ...key, mine: key.id === keyId }));
  };

  createAccessKey = async (input: NorthCXAccessKeyInput): Promise<NorthCXNewAccessKey> => {
    const { id, key, name } = await this.request<{ id: string; key: string; name: string }>(
      '/v1/keys',
      input,
    );
    return { id, name, secret: key };
  };

  /** It stops working at once and cannot be brought back. NorthCX refuses to remove the last admin key. */
  removeAccessKey = async (id: string) => {
    await this.request(`/v1/keys/${encodeURIComponent(id)}/revoke`, {});
  };
}
