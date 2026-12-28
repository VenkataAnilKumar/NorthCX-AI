import type { NorthCXAuditFilter, NorthCXAuditPage } from '@northcx/types';
import useSWRInfinite from 'swr/infinite';

import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

/** The audit log, a page at a time: each page starts after the last entry of the one before. */
export const useAuditLog = (filter: NorthCXAuditFilter) =>
  useSWRInfinite(
    (_, previous: NorthCXAuditPage | null) =>
      previous && !previous.more
        ? null
        : (['northcx', 'auditLog', filter, previous?.entries.at(-1)?.id] as const),
    ([, , wanted, before]) => api.auditLog({ ...wanted, before }),
    { keepPreviousData: true, revalidateOnFocus: false },
  );

export const useAuditNames = () => useClientDataSWR(['northcx', 'auditNames'], api.auditNames);
