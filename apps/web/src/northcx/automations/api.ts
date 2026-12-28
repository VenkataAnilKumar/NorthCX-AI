import type { NorthCXAutomationAction, NorthCXAutomationDefinition } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  answerAutomationRun: (id: string, approve: boolean, note?: string) =>
    lambdaClient.northcx.answerAutomationRun.mutate({ approve, id, note }),
  automation: (id: string) => lambdaClient.northcx.automation.query({ id }),
  automationCatalog: () => lambdaClient.northcx.automationCatalog.query(),
  automationRun: (id: string) => lambdaClient.northcx.automationRun.query({ id }),
  automationRuns: (id: string) => lambdaClient.northcx.automationRuns.query({ id }),
  changeAutomation: (id: string, action: NorthCXAutomationAction, note?: string) =>
    lambdaClient.northcx.changeAutomation.mutate({ action, id, note }),
  newAutomationSecret: (id: string) => lambdaClient.northcx.newAutomationSecret.mutate({ id }),
  runAutomation: (id: string) => lambdaClient.northcx.runAutomation.mutate({ id }),
  saveAutomation: (definition: NorthCXAutomationDefinition, isNew: boolean) =>
    lambdaClient.northcx.saveAutomation.mutate({ definition, isNew }),
  switchAutomations: (enabled: boolean) =>
    lambdaClient.northcx.switchAutomations.mutate({ enabled }),
};
