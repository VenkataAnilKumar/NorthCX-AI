import type {
  AgentServer,
  NorthCXChannel,
  NorthCXEmailChannel,
  NorthCXEmailInput,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const EMAIL = '/v1/channels/email';
/** It waits for one or two mail servers, 15 seconds at most for each step. */
const MAIL = { timeout: 60_000 };

/** What the agent server offers the connections tab. No answer holds a password. */
export class ConnectionsApi extends NorthCXClient {
  channels = async (): Promise<NorthCXChannel[]> =>
    (await this.request<AgentServer.ChannelList>('/v1/channels')).channels;

  emailChannel = () => this.request<NorthCXEmailChannel>(EMAIL);

  /** NorthCX signs in to the mail servers first and saves nothing if that fails. */
  saveEmailChannel = (input: NorthCXEmailInput) =>
    this.request<NorthCXEmailChannel>(EMAIL, input, { ...MAIL, method: 'PUT' });

  switchEmailChannel = (enabled: boolean) =>
    this.request<NorthCXEmailChannel>(
      `${EMAIL}/enabled`,
      { enabled } satisfies AgentServer.EnabledBody,
      MAIL,
    );

  testEmailChannel = async (to: string) => {
    await this.request(`${EMAIL}/test`, { to } satisfies AgentServer.EmailTestBody, MAIL);
  };

  removeEmailChannel = async () => {
    await this.request(EMAIL, undefined, { method: 'DELETE' });
  };
}
