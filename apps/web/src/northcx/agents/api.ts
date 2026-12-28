import type {
  NorthCXAgentSpec,
  NorthCXNewAgent,
  NorthCXReleaseDecision,
  NorthCXTryTurn,
} from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  overview: () => lambdaClient.northcx.overview.query(),
  actions: () => lambdaClient.northcx.actions.query(),
  draftSummary: (id: string) => lambdaClient.northcx.draftSummary.query({ id }),
  agentDrafts: () => lambdaClient.northcx.agentDrafts.query(),
  agentTemplates: () => lambdaClient.northcx.agentTemplates.query(),
  createAgent: (input: NorthCXNewAgent) => lambdaClient.northcx.createAgent.mutate(input),
  agentVersion: (id: string, version: number) =>
    lambdaClient.northcx.agentVersion.query({ id, version }),
  agentVersions: (id: string) => lambdaClient.northcx.agentVersions.query({ id }),
  liveAgent: (id: string) => lambdaClient.northcx.liveAgent.query({ id }),
  decideRelease: (id: string, decision: NorthCXReleaseDecision, note?: string) =>
    lambdaClient.northcx.decideRelease.mutate({ decision, id, note }),
  releaseRequests: (agent?: string) => lambdaClient.northcx.releaseRequests.query({ agent }),
  releaseAgent: (id: string, version: number, environment: 'production' | 'staging') =>
    lambdaClient.northcx.releaseAgent.mutate({ environment, id, version }),
  releaseChecklist: (id: string, version: number) =>
    lambdaClient.northcx.releaseChecklist.query({ id, version }),
  rollBackAgent: (id: string, toVersion?: number) =>
    lambdaClient.northcx.rollBackAgent.mutate({ id, toVersion }),
  saveAgent: (spec: NorthCXAgentSpec, note?: string) =>
    lambdaClient.northcx.saveAgent.mutate({ note, spec }),
  tryAgent: (spec: NorthCXAgentSpec, history: NorthCXTryTurn[], message: string) =>
    lambdaClient.northcx.tryAgent.mutate({ history, message, spec }),
};
