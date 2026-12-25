import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bootstrapServer } from './bootstrap';

const mocks = vi.hoisted(() => ({
  fileLogger: vi.fn(),
  installFetchDataCache: vi.fn(),
  register: vi.fn(),
  resume: vi.fn(async () => {}),
}));

vi.mock('@/libs/debug-file-logger', () => {
  mocks.fileLogger();
  return {};
});
vi.mock('@northcx/database', () => ({ getServerDB: async () => 'db' }));
vi.mock('@/business/server/agent-transfer/jobRunner', () => ({
  resumePendingAgentTransferJobs: mocks.resume,
}));
vi.mock('@northcx/observability-otel/node', () => ({ register: mocks.register }));
vi.mock('../utils/fetchDataCache', () => ({ installFetchDataCache: mocks.installFetchDataCache }));

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mocks.register.mockClear();
  mocks.resume.mockClear();
});

describe('bootstrapServer', () => {
  it('resumes jobs and registers telemetry on a self-hosted server', async () => {
    await bootstrapServer({
      DATABASE_URL: 'postgres://db',
      ENABLE_TELEMETRY: '1',
      NODE_ENV: 'production',
    });
    await settle();

    expect(mocks.installFetchDataCache).toHaveBeenCalled();
    expect(mocks.resume).toHaveBeenCalledWith('db');
    expect(mocks.register).toHaveBeenCalledWith({ version: expect.any(String) });
  });

  it('lets the hosted build register telemetry in place of the default', async () => {
    const registerTelemetry = vi.fn(async () => {});

    await bootstrapServer({ ENABLE_TELEMETRY: '1', NODE_ENV: 'production' }, { registerTelemetry });

    expect(registerTelemetry).toHaveBeenCalledOnce();
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('does nothing that needs a database without one, nor telemetry in development', async () => {
    await bootstrapServer({ ENABLE_TELEMETRY: '1', NODE_ENV: 'development' });
    await settle();

    expect(mocks.fileLogger).toHaveBeenCalled();
    expect(mocks.resume).not.toHaveBeenCalled();
    expect(mocks.register).not.toHaveBeenCalled();
  });
});
