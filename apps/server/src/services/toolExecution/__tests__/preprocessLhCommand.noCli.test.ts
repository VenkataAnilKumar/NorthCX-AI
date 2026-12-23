import { expect, it, vi } from 'vitest';

import { preprocessLhCommand, signDeviceRunToken } from '../preprocessLhCommand';

const jwt = vi.hoisted(() => ({ signHeteroOperationJWT: vi.fn(), signUserJWT: vi.fn() }));

vi.mock('@/libs/trpc/utils/internalJwt', () => jwt);
vi.mock('@/envs/app', () => ({ appEnv: { APP_URL: 'https://app.example.com' } }));

it('changes no command and signs nothing when there is no command-line tool', async () => {
  expect(await preprocessLhCommand('lh topic list', 'user-1')).toEqual({
    command: 'lh topic list',
    isLhCommand: false,
    skipSkillLookup: false,
  });
  expect(await signDeviceRunToken({ operationId: 'op-1', userId: 'user-1' })).toBeUndefined();
  expect(jwt.signUserJWT).not.toHaveBeenCalled();
  expect(jwt.signHeteroOperationJWT).not.toHaveBeenCalled();
});

it('still refuses a visitor of a shared agent', async () => {
  const result = await preprocessLhCommand('lh topic list', 'user-1', undefined, true);

  expect(result.error).toBeTruthy();
});
