import type {
  AgentServer,
  NorthCXChannel,
  NorthCXEmailChannel,
  NorthCXEmailInput,
  NorthCXShop,
  NorthCXShopInput,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const EMAIL = '/v1/channels/email';
const SHOP = '/v1/shop';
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

  shop = () => this.request<NorthCXShop>(SHOP);

  /** NorthCX tries the key in the shop first and saves nothing if that fails. */
  saveShop = (input: NorthCXShopInput) =>
    this.request<NorthCXShop>(SHOP, input, { method: 'PUT', timeout: 90_000 });

  switchShop = (enabled: boolean) =>
    this.request<NorthCXShop>(`${SHOP}/enabled`, { enabled } satisfies AgentServer.EnabledBody);

  limitRefunds = (amount: number | null) =>
    this.request<NorthCXShop>(`${SHOP}/refund-limit`, {
      amount,
    } satisfies AgentServer.RefundLimitBody);

  removeShop = async () => {
    await this.request(SHOP, undefined, { method: 'DELETE' });
  };
}
