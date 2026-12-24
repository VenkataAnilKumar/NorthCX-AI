import type { NorthCXEmailInput, NorthCXShopInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  channels: () => lambdaClient.northcx.channels.query(),
  emailChannel: () => lambdaClient.northcx.emailChannel.query(),
  limitRefunds: (amount: number | null) => lambdaClient.northcx.limitRefunds.mutate({ amount }),
  removeEmailChannel: () => lambdaClient.northcx.removeEmailChannel.mutate(),
  removeShop: () => lambdaClient.northcx.removeShop.mutate(),
  saveEmailChannel: (input: NorthCXEmailInput) =>
    lambdaClient.northcx.saveEmailChannel.mutate(input),
  saveShop: (input: NorthCXShopInput) => lambdaClient.northcx.saveShop.mutate(input),
  shop: () => lambdaClient.northcx.shop.query(),
  switchEmailChannel: (enabled: boolean) =>
    lambdaClient.northcx.switchEmailChannel.mutate({ enabled }),
  switchShop: (enabled: boolean) => lambdaClient.northcx.switchShop.mutate({ enabled }),
  testEmailChannel: (to: string) => lambdaClient.northcx.testEmailChannel.mutate({ to }),
};
