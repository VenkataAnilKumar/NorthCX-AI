import { describe, expect, it, vi } from 'vitest';

import { createSandboxService } from '../index';

vi.mock('@/envs/app', () => ({ appEnv: { APP_URL: 'https://northcx.example.com' } }));
vi.mock('@/envs/sandbox', () => ({
  sandboxEnv: {
    ONLYBOXES_BASE_URL: 'https://onlyboxes.example.com',
    ONLYBOXES_JIT_SIGNING_KEY: 'jit-signing-key',
  },
}));

describe('createSandboxService', () => {
  it('runs on the configured Onlyboxes server', () => {
    const service = createSandboxService({ topicId: 'topic-1', userId: 'user-1' });

    expect(service.capabilities.languages).toEqual(['python', 'javascript', 'typescript']);
  });
});
