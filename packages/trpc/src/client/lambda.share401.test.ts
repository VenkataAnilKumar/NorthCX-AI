import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { lambdaClient } from './lambda';

/**
 * A shared topic page can render something that asks for the reader's own
 * tasks. That runs on an authed procedure, so an anonymous viewer gets 401, and
 * the global 401 handler used to send the reader to /signin with
 * reason=sessionExpired — or log a signed-in reader out. A public share page must never do either because of a side query
 * it cannot authorize.
 */

const openLogin = vi.fn<(reason?: string) => void>();
const logout = vi.fn();
const userState = { isSignedIn: false, logout, openLogin };

vi.mock('@/const/version', () => ({ isDesktop: false }));
vi.mock('@/services/_auth', () => ({ createHeaderWithAuth: async () => ({}) }));
vi.mock('@/business/client/trpc-headers', () => ({ getBusinessTrpcHeaders: async () => ({}) }));
vi.mock('i18next', () => ({ t: (key: string) => key }));
vi.mock('@/store/user/store', () => ({ getUserStoreState: () => userState }));
vi.mock('@/components/Error/loginRequiredNotification', () => ({
  loginRequired: { redirect: ({ reason }: { reason?: string } = {}) => openLogin(reason) },
}));

const unauthorized = (path: string) =>
  new Response(
    JSON.stringify({
      error: {
        json: {
          code: -32_001,
          data: { code: 'UNAUTHORIZED', httpStatus: 401, path },
          message: 'UNAUTHORIZED',
        },
      },
    }),
    { headers: { 'content-type': 'application/json' }, status: 401 },
  );

describe('lambdaClient 401 handling on a public share page', () => {
  const fetchMock = vi.fn();
  let clock = 1_000_000_000_000;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('location', new URL('http://localhost/share/t/TFhGJfa4'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // step past the handler's 5s 401 debounce between cases
    clock += 60_000;
    vi.spyOn(Date, 'now').mockReturnValue(clock);
    openLogin.mockReset();
    logout.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it('does not send an anonymous reader to /signin when task.detail is 401', async () => {
    userState.isSignedIn = false;
    fetchMock.mockResolvedValue(unauthorized('task.detail'));

    await expect(lambdaClient.task.detail.query({ id: 'T-1' })).rejects.toBeDefined();
    // the handler awaits dynamic imports before redirecting
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(openLogin).not.toHaveBeenCalled();
  });

  it('does not log a signed-in non-owner out when task.list is 401', async () => {
    userState.isSignedIn = true;
    fetchMock.mockResolvedValue(unauthorized('task.list'));

    await expect(lambdaClient.task.list.query({})).rejects.toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(logout).not.toHaveBeenCalled();
  });
});

describe('lambdaClient 401 handling outside share pages', () => {
  const fetchMock = vi.fn();
  let clock = 2_000_000_000_000;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('location', new URL('http://localhost/agent/agt_1'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clock += 60_000;
    vi.spyOn(Date, 'now').mockReturnValue(clock);
    openLogin.mockReset();
    logout.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it('asks a reader without a session to sign in, without the session-expired notice', async () => {
    userState.isSignedIn = false;
    fetchMock.mockResolvedValue(unauthorized('task.detail'));

    await expect(lambdaClient.task.detail.query({ id: 'T-1' })).rejects.toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(openLogin).toHaveBeenCalledTimes(1);
    expect(openLogin).toHaveBeenCalledWith(undefined);
  });

  it('still logs a signed-in user out with reason=sessionExpired', async () => {
    userState.isSignedIn = true;
    fetchMock.mockResolvedValue(unauthorized('task.list'));

    await expect(lambdaClient.task.list.query({})).rejects.toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(logout).toHaveBeenCalledTimes(1);
    const { redirectTo } = logout.mock.calls[0][0] as { redirectTo: string };
    const params = new URL(redirectTo, 'http://localhost').searchParams;
    expect(params.get('reason')).toBe('sessionExpired');
    expect(params.get('callbackUrl')).toBe('http://localhost/agent/agt_1');
  });
});
