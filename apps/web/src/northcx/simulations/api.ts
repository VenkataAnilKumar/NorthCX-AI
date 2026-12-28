import type { NorthCXTestDefinition } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  createTest: (test: NorthCXTestDefinition) => lambdaClient.northcx.createTest.mutate(test),
  deleteTest: (name: string) => lambdaClient.northcx.deleteTest.mutate({ name }),
  draftTest: (sessionId: string) => lambdaClient.northcx.draftTest.mutate({ sessionId }),
  test: (name: string) => lambdaClient.northcx.test.query({ name }),
  testRun: (id: string) => lambdaClient.northcx.testRun.query({ id }),
  testRuns: () => lambdaClient.northcx.testRuns.query(),
  updateTest: (test: NorthCXTestDefinition) => lambdaClient.northcx.updateTest.mutate(test),
};
