import type { NorthCXLimitsInput, NorthCXPriceInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  costs: (days: number) => lambdaClient.northcx.costs.query({ days }),
  removeLimits: () => lambdaClient.northcx.removeLimits.mutate(),
  removePrice: (model: string) => lambdaClient.northcx.removePrice.mutate({ model }),
  saveLimits: (input: NorthCXLimitsInput) => lambdaClient.northcx.saveLimits.mutate(input),
  savePrice: (input: NorthCXPriceInput) => lambdaClient.northcx.savePrice.mutate(input),
};
