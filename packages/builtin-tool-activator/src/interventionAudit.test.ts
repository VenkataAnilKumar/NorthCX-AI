import { describe, expect, it } from 'vitest';

import { activateToolsAudit } from './interventionAudit';

const metadata = { enabledToolIds: ['builtin-webhook', 'northcx-web-browsing'] };

describe('activateToolsAudit', () => {
  it('lets a request for tools the run already offers through without asking', async () => {
    expect(await activateToolsAudit({ identifiers: ['builtin-webhook'] }, metadata)).toBe(false);
    expect(
      await activateToolsAudit(
        { identifiers: ['builtin-webhook____listWebhooks', 'northcx-web-browsing'] },
        metadata,
      ),
    ).toBe(false);
  });

  it('asks when any requested identifier is not already offered', async () => {
    expect(
      await activateToolsAudit({ identifiers: ['builtin-webhook', 'northcx-notebook'] }, metadata),
    ).toBe(true);
    expect(await activateToolsAudit({ identifiers: ['webhook'] }, metadata)).toBe(true);
  });

  it('asks when the run reports no enabled tools or the request is empty', async () => {
    expect(await activateToolsAudit({ identifiers: ['builtin-webhook'] }, {})).toBe(true);
    expect(await activateToolsAudit({ identifiers: [] }, metadata)).toBe(true);
    expect(await activateToolsAudit({}, metadata)).toBe(true);
  });
});
