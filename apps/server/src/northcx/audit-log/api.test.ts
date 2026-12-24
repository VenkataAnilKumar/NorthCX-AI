// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { answer, KEY, mockAgentServer, sent, SERVER } from '@/server/northcx/shared/testing';

import { AuditLogApi } from './api';

const service = new AuditLogApi(SERVER, KEY);

mockAgentServer();

describe('AuditLogApi', () => {
  it('asks for one page, with only the filters given', async () => {
    answer({ entries: Array.from({ length: 50 }, (_, i) => ({ id: 90 - i })) });

    const page = await service.auditLog({ actor: 'Ana Ruiz', before: 91 });

    expect(page.more).toBe(true);
    expect(page.entries).toHaveLength(50);
    const url = new URL(sent().url);
    expect(url.pathname).toBe('/v1/audit');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      actor_name: 'Ana Ruiz',
      before: '91',
      limit: '50',
    });
  });

  it('knows the last page', async () => {
    answer({ entries: [{ id: 1 }] });

    await expect(service.auditLog({})).resolves.toEqual({ entries: [{ id: 1 }], more: false });
  });
});
