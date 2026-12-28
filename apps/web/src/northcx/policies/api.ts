import type { NorthCXPolicyDecision, NorthCXPolicyDraft, NorthCXPolicyProof } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  decidePolicy: (id: string, decision: NorthCXPolicyDecision, note?: string) =>
    lambdaClient.northcx.decidePolicy.mutate({ decision, id, note }),
  policies: () => lambdaClient.northcx.policies.query(),
  policyActions: () => lambdaClient.northcx.policyActions.query(),
  savePolicy: (draft: NorthCXPolicyDraft) => lambdaClient.northcx.savePolicy.mutate(draft),
  tryPolicy: ({ cases, config, policy }: NorthCXPolicyDraft): Promise<NorthCXPolicyProof> =>
    lambdaClient.northcx.tryPolicy.mutate({ cases, config, policy }),
};
