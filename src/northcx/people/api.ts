import type { NorthCXAccessKeyInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  accessKeys: () => lambdaClient.northcx.accessKeys.query(),
  createAccessKey: (input: NorthCXAccessKeyInput) =>
    lambdaClient.northcx.createAccessKey.mutate(input),
  removeAccessKey: (id: string) => lambdaClient.northcx.removeAccessKey.mutate({ id }),
};
