import type {
  AgentServer,
  NorthCXChannel,
  NorthCXEmailChannel,
  NorthCXEmailInput,
  NorthCXPhoneChannel,
  NorthCXPhoneId,
  NorthCXPhoneInput,
  NorthCXShop,
  NorthCXShopInput,
  NorthCXSystem,
  NorthCXSystemChange,
  NorthCXSystemInput,
  NorthCXSystemList,
  NorthCXSystemReview,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const EMAIL = '/v1/channels/email';
const phone = (id: NorthCXPhoneId) => `/v1/channels/${id}`;
const SHOP = '/v1/shop';
const SYSTEMS = '/v1/connections';
/** NorthCX waits up to 30 seconds for a system to answer. */
const ASKS_THE_SYSTEM = { timeout: 45_000 };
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

  phoneChannel = (id: NorthCXPhoneId) => this.request<NorthCXPhoneChannel>(phone(id));

  /** NorthCX asks Twilio or Meta first and saves nothing if they refuse. */
  savePhoneChannel = ({ id, ...input }: NorthCXPhoneInput) =>
    this.request<NorthCXPhoneChannel>(phone(id), input, { ...ASKS_THE_SYSTEM, method: 'PUT' });

  switchPhoneChannel = (id: NorthCXPhoneId, enabled: boolean) =>
    this.request<NorthCXPhoneChannel>(`${phone(id)}/enabled`, {
      enabled,
    } satisfies AgentServer.EnabledBody);

  removePhoneChannel = async (id: NorthCXPhoneId) => {
    await this.request(phone(id), undefined, { method: 'DELETE' });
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

  systems = () => this.request<NorthCXSystemList>(SYSTEMS);

  /** NorthCX asks the system for its actions first and saves nothing if that fails. */
  addSystem = (input: NorthCXSystemInput) =>
    this.request<NorthCXSystem>(
      SYSTEMS,
      input satisfies AgentServer.ConnectionBody,
      ASKS_THE_SYSTEM,
    );

  changeSystem = ({ id, ...change }: NorthCXSystemChange) =>
    this.request<NorthCXSystem>(
      `${SYSTEMS}/${encodeURIComponent(id)}`,
      change satisfies AgentServer.ConnectionUpdateBody,
      { ...ASKS_THE_SYSTEM, method: 'PUT' },
    );

  reviewSystem = (id: string) =>
    this.request<NorthCXSystemReview>(
      `${SYSTEMS}/${encodeURIComponent(id)}/review`,
      {},
      ASKS_THE_SYSTEM,
    );

  allowActions = (id: string, tools: Record<string, string>) =>
    this.request<NorthCXSystem>(
      `${SYSTEMS}/${encodeURIComponent(id)}/approve`,
      { tools } satisfies AgentServer.ApproveBody,
      ASKS_THE_SYSTEM,
    );

  removeSystem = async (id: string) => {
    await this.request(`${SYSTEMS}/${encodeURIComponent(id)}`, undefined, { method: 'DELETE' });
  };
}
