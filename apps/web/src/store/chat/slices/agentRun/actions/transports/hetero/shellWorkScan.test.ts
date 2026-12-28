import { describe, expect, it, vi } from 'vitest';

import { createShellWorkScan } from './shellWorkScan';

const setup = ({ registered = 1, topicId = 'tpc_1' as string | null } = {}) => {
  const deps = {
    refresh: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue({ registered }),
    topicId,
  };
  return { deps, scan: createShellWorkScan(deps) };
};

describe('createShellWorkScan', () => {
  it('scans the run on the final message and refreshes when a card was registered', async () => {
    const { deps, scan } = setup();
    await scan.complete('msg_final', ['msg_tool1', 'msg_tool2']);

    expect(deps.register).toHaveBeenCalledWith({
      anchorMessageId: 'msg_final',
      messageIds: ['msg_tool1', 'msg_tool2'],
      topicId: 'tpc_1',
    });
    expect(deps.refresh).toHaveBeenCalledWith('tpc_1');
  });

  it('does not refresh when nothing was registered', async () => {
    const { deps, scan } = setup({ registered: 0 });
    await scan.complete('msg_final', ['msg_tool1']);
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('keeps the most recent 500 calls of a longer run', async () => {
    const { deps, scan } = setup();
    const ids = Array.from({ length: 501 }, (_, i) => `msg_${i}`);
    await scan.complete('msg_final', ids);
    expect(deps.register.mock.calls[0][0].messageIds).toEqual(ids.slice(1));
  });

  it('skips a run without a topic, a final message or tool calls', async () => {
    const topicless = setup({ topicId: null });
    await topicless.scan.complete('msg_final', ['msg_tool1']);
    const { deps, scan } = setup();
    await scan.complete(undefined, ['msg_tool1']);
    await scan.complete('msg_final', []);

    expect(topicless.deps.register).not.toHaveBeenCalled();
    expect(deps.register).not.toHaveBeenCalled();
  });

  it('reports a failed scan without throwing', async () => {
    const { deps, scan } = setup();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    deps.register.mockRejectedValue(new Error('offline'));

    await expect(scan.complete('msg_final', ['msg_tool1'])).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
