import type { NorthCXAccessKeyInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  accessKeys: () => lambdaClient.northcx.accessKeys.query(),
  createAccessKey: (input: NorthCXAccessKeyInput) =>
    lambdaClient.northcx.createAccessKey.mutate(input),
  giveRole: (id: string, role: string, name: string) =>
    lambdaClient.northcx.giveRole.mutate({ id, name, role }),
  people: () => lambdaClient.northcx.people.query(),
  removePerson: (id: string) => lambdaClient.northcx.removePerson.mutate({ id }),
  removeAccessKey: (id: string) => lambdaClient.northcx.removeAccessKey.mutate({ id }),
};
