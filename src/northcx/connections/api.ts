import type {
  NorthCXEmailInput,
  NorthCXShopInput,
  NorthCXSystemChange,
  NorthCXSystemInput,
} from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  addSystem: (input: NorthCXSystemInput) => lambdaClient.northcx.addSystem.mutate(input),
  allowActions: (input: { id: string; tools: Record<string, string> }) =>
    lambdaClient.northcx.allowActions.mutate(input),
  changeSystem: (input: NorthCXSystemChange) => lambdaClient.northcx.changeSystem.mutate(input),
  channels: () => lambdaClient.northcx.channels.query(),
  emailChannel: () => lambdaClient.northcx.emailChannel.query(),
  limitRefunds: (amount: number | null) => lambdaClient.northcx.limitRefunds.mutate({ amount }),
  removeEmailChannel: () => lambdaClient.northcx.removeEmailChannel.mutate(),
  removeShop: () => lambdaClient.northcx.removeShop.mutate(),
  removeSystem: (id: string) => lambdaClient.northcx.removeSystem.mutate({ id }),
  reviewSystem: (id: string) => lambdaClient.northcx.reviewSystem.mutate({ id }),
  saveEmailChannel: (input: NorthCXEmailInput) =>
    lambdaClient.northcx.saveEmailChannel.mutate(input),
  saveShop: (input: NorthCXShopInput) => lambdaClient.northcx.saveShop.mutate(input),
  shop: () => lambdaClient.northcx.shop.query(),
  switchEmailChannel: (enabled: boolean) =>
    lambdaClient.northcx.switchEmailChannel.mutate({ enabled }),
  switchShop: (enabled: boolean) => lambdaClient.northcx.switchShop.mutate({ enabled }),
  systems: () => lambdaClient.northcx.systems.query(),
  testEmailChannel: (to: string) => lambdaClient.northcx.testEmailChannel.mutate({ to }),
};
