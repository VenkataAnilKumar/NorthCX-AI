import type { NorthCXEmailInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  channels: () => lambdaClient.northcx.channels.query(),
  emailChannel: () => lambdaClient.northcx.emailChannel.query(),
  removeEmailChannel: () => lambdaClient.northcx.removeEmailChannel.mutate(),
  saveEmailChannel: (input: NorthCXEmailInput) =>
    lambdaClient.northcx.saveEmailChannel.mutate(input),
  switchEmailChannel: (enabled: boolean) =>
    lambdaClient.northcx.switchEmailChannel.mutate({ enabled }),
  testEmailChannel: (to: string) => lambdaClient.northcx.testEmailChannel.mutate({ to }),
};
