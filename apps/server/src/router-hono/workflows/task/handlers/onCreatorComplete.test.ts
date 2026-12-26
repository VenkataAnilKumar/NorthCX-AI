import { beforeEach, describe, expect, it, vi } from 'vitest';

import { onCreatorComplete } from './onCreatorComplete';

const { areDelivered, completeCreatorWakeup, getServerDB } = vi.hoisted(() => ({
  areDelivered: vi.fn(),
  completeCreatorWakeup: vi.fn(),
  getServerDB: vi.fn(),
}));

vi.mock('@/database/server', () => ({ getServerDB }));
vi.mock('@/server/services/taskResultBridge', () => ({
  TaskResultBridgeService: vi.fn(function () {
    return { completeCreatorWakeup };
  }),
}));
vi.mock('@/server/services/taskResultBridge/redisStore', () => ({
  TaskResultCallbackRedisStore: vi.fn(function () {
    return {
      areDelivered,
    };
  }),
}));

const makeContext = (body: Record<string, unknown>) => {
  const json = vi.fn(function (payload, status = 200) {
    return { payload, status };
  });
  return {
    context: { json, req: { json: vi.fn().mockResolvedValue(body) } } as any,
    json,
  };
};

const payload = {
  agentId: 'agent-creator',
  operationId: 'op-creator',
  originTopicId: 'topic-origin',
  reason: 'done',
  receiptIds: ['receipt-1'],
  userId: 'user-1',
};

describe('onCreatorComplete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerDB.mockResolvedValue({});
    completeCreatorWakeup.mockResolvedValue(undefined);
    areDelivered.mockResolvedValue(false);
  });

  it('settles the receipts of the finished creator run', async () => {
    const { context } = makeContext(payload);

    expect(await onCreatorComplete(context)).toMatchObject({ status: 200 });
    expect(completeCreatorWakeup).toHaveBeenCalledWith({
      agentId: 'agent-creator',
      originTopicId: 'topic-origin',
      receiptIds: ['receipt-1'],
    });
  });

  it('answers 500 when settling fails, so the queue delivers again', async () => {
    completeCreatorWakeup.mockRejectedValue(new Error('Redis unavailable'));
    const { context } = makeContext(payload);

    expect(await onCreatorComplete(context)).toMatchObject({ status: 500 });
  });

  it('does nothing once the receipts were settled', async () => {
    areDelivered.mockResolvedValue(true);
    const { context } = makeContext(payload);

    expect(await onCreatorComplete(context)).toMatchObject({
      payload: { deduped: true, success: true },
      status: 200,
    });
    expect(completeCreatorWakeup).not.toHaveBeenCalled();
  });
});
