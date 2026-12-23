import { expect, it, vi } from 'vitest';

import { SkillCaptureService } from '../index';

vi.mock('@/database/utils/agent-access', () => ({ assertAgentUsableBy: vi.fn() }));

it('refuses to start a run that could not read its conversations', async () => {
  const service = new SkillCaptureService({} as never, 'user-1');

  await expect(service.capture('agent-1', 'topic-1')).rejects.toMatchObject({
    code: 'PRECONDITION_FAILED',
    message: expect.stringContaining('command-line tool'),
  });
});
