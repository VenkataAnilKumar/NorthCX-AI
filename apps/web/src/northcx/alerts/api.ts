import type { NorthCXAlertRuleInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  alerts: () => lambdaClient.northcx.alerts.query(),
  saveEmails: (emails: string[]) => lambdaClient.northcx.saveAlertEmails.mutate({ emails }),
  saveRule: (input: NorthCXAlertRuleInput) => lambdaClient.northcx.saveAlertRule.mutate(input),
  test: () => lambdaClient.northcx.testAlert.mutate(),
};
