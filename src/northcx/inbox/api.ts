import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  decide: (id: string, approved: boolean, note?: string) =>
    lambdaClient.northcx.decide.mutate({ approved, id, note }),
  settle: (id: string, happened: boolean, note: string) =>
    lambdaClient.northcx.settleApproval.mutate({ happened, id, note }),
  resolve: (id: string, note: string, returnToAgent: boolean) =>
    lambdaClient.northcx.resolve.mutate({ id, note, returnToAgent }),
};
