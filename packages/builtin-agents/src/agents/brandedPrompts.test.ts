import type * as BusinessConst from '@northcx/business-const';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 30_000 });

/**
 * The built-in agents' prompts are what the assistant answers "who are you?"
 * with. They must name the configured brand; no upstream name may survive.
 */
const loadPrompts = async (
  branding?: Partial<Record<'BRANDING_INBOX_TITLE' | 'BRANDING_NAME', string>>,
) => {
  vi.resetModules();
  if (branding) {
    vi.doMock('@northcx/business-const', async (importOriginal) => ({
      ...(await importOriginal<typeof BusinessConst>()),
      ...branding,
    }));
    // Under vitest 5 a `doMock` only lands once the test file itself imports
    // something, so pull the mocked module in before the prompts.
    await import('@northcx/business-const');
  }

  const [inbox, agentBuilder, supervisor] = await Promise.all([
    import('./inbox/systemRole'),
    import('./agent-builder/systemRole'),
    import('./group-supervisor/systemRole'),
  ]);

  return {
    agentBuilder: agentBuilder.systemRoleTemplate,
    inbox: inbox.createSystemRole(),
    inboxNamed: inbox.createSystemRole({ name: 'Mia' }),
    supervisor: supervisor.supervisorSystemRole,
  };
};

afterEach(() => {
  vi.doUnmock('@northcx/business-const');
  vi.resetModules();
});

describe('built-in agent prompts', () => {
  it('name the product under default branding', async () => {
    const prompts = await loadPrompts();

    expect(prompts.inbox).toContain('You are NorthCX AI, an AI Agent');
    expect(prompts.agentBuilder).toContain(
      'You are NorthCX AI, an Agent Builder integrated into NorthCX.',
    );
    expect(prompts.supervisor).toContain(
      'You are NorthCX AI, an intelligent team coordinator developed by NorthCX,',
    );
  });

  it('introduce the renamed assistant and product under custom branding', async () => {
    const prompts = await loadPrompts({ BRANDING_INBOX_TITLE: 'Acme AI', BRANDING_NAME: 'Acme' });

    expect(prompts.inbox).toContain('You are Acme AI, an AI Agent');
    expect(prompts.agentBuilder).toContain(
      'You are Acme AI, an Agent Builder integrated into Acme.',
    );
    expect(prompts.supervisor).toContain(
      'You are Acme AI, an intelligent team coordinator developed by Acme,',
    );
    for (const prompt of [prompts.inbox, prompts.agentBuilder, prompts.supervisor]) {
      expect(prompt).not.toMatch(
        /You are NorthCX\b|NorthCXAI|developed by NorthCX|integrated into NorthCX/,
      );
    }
  });

  it('still prefer the name the user gave the assistant', async () => {
    const prompts = await loadPrompts({ BRANDING_INBOX_TITLE: 'Acme AI', BRANDING_NAME: 'Acme' });

    expect(prompts.inboxNamed).toContain('You are Mia, an AI Agent');
  });
});
