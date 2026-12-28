import type { NorthCXAuditFilter } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  auditLog: (filter: NorthCXAuditFilter & { before?: number }) =>
    lambdaClient.northcx.auditLog.query(filter),
  auditNames: () => lambdaClient.northcx.auditNames.query(),
  checkAuditLog: () => lambdaClient.northcx.checkAuditLog.query(),
};
