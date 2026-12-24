import type {
  NorthCXAuditCheck,
  NorthCXAuditEntry,
  NorthCXAuditFilter,
  NorthCXAuditPage,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** How many audit entries are read at a time. */
const AUDIT_PAGE = 50;

/** What the agent server offers the audit log tab. */
export class AuditLogApi extends NorthCXClient {
  /** Newest first. `before` continues after the last entry of the page before. */
  auditLog = async ({
    action,
    actor,
    before,
  }: NorthCXAuditFilter & { before?: number }): Promise<NorthCXAuditPage> => {
    const query = new URLSearchParams({ limit: String(AUDIT_PAGE) });
    if (action) query.set('action', action);
    if (actor) query.set('actor_name', actor);
    if (before) query.set('before', String(before));
    const { entries } = await this.request<{ entries: NorthCXAuditEntry[] }>(`/v1/audit?${query}`);
    return { entries, more: entries.length >= AUDIT_PAGE };
  };

  auditNames = () => this.request<{ actions: string[]; actors: string[] }>('/v1/audit/names');

  /** NorthCX goes through the whole log. */
  checkAuditLog = () =>
    this.request<NorthCXAuditCheck>('/v1/audit/verify', undefined, { timeout: 120_000 });
}
