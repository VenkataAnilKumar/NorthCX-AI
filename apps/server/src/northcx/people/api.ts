import type {
  AgentServer,
  NorthCXAccessKey,
  NorthCXAccessKeyInput,
  NorthCXNewAccessKey,
  NorthCXPeople,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** What the agent server offers the people tab. */
export class PeopleApi extends NorthCXClient {
  /** Everybody who opened NorthCX with their sign-in, newest first. */
  people = async (): Promise<NorthCXPeople> => {
    const [{ people, signIn }, { keyId }] = await Promise.all([
      this.request<AgentServer.People>('/v1/people'),
      this.me(),
    ]);
    return { people: people.map((person) => ({ ...person, mine: person.id === keyId })), signIn };
  };

  /** Also changes a role, and brings back somebody who was removed. */
  giveRole = async (id: string, role: string, name: string) => {
    await this.request(
      `/v1/people/${encodeURIComponent(id)}`,
      { name, role } satisfies AgentServer.PersonRoleBody,
      { method: 'PUT' },
    );
  };

  /** Their access ends at once. NorthCX refuses to remove the last admin. */
  removePerson = async (id: string) => {
    await this.request(`/v1/people/${encodeURIComponent(id)}/remove`, {});
  };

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
