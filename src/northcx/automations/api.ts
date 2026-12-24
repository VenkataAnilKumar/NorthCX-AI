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
  runAutomation: (id: string) => lambdaClient.northcx.runAutomation.mutate({ id }),
  saveAutomation: (definition: NorthCXAutomationDefinition, isNew: boolean) =>
    lambdaClient.northcx.saveAutomation.mutate({
      // The server refuses a webhook, which these screens never make.
      definition: definition as Parameters<
        typeof lambdaClient.northcx.saveAutomation.mutate
      >[0]['definition'],
      isNew,
    }),
  switchAutomations: (enabled: boolean) =>
    lambdaClient.northcx.switchAutomations.mutate({ enabled }),
};
