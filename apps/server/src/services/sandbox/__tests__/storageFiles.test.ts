import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSandboxStorageClient, SandboxStorageFilesError } from '../storageFiles';

const client = createSandboxStorageClient({ baseURL: 'http://market.test', headers: {} });

const respond = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        headers: { 'Content-Type': 'application/json' },
        status,
      }),
    ),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createSandboxStorageClient', () => {
  it('should surface the market reason when a request fails', async () => {
    // The market answers a failed file operation with OAuth-style
    // `error` / `error_description`, not `message`.
    respond(500, {
      error: 'tool_execution_failed',
      error_description: 'Could not delete: reports',
    });

    const error = await client.deleteFile({ path: 'reports', recursive: true }).catch((e) => e);

    expect(error).toBeInstanceOf(SandboxStorageFilesError);
    expect(error.status).toBe(500);
    expect(error.message).toBe('Could not delete: reports');
  });

  it('should fall back to the status when the body carries no reason', async () => {
    respond(500, { error: 'workspace_delete_failed' });

    const error = await client.deleteFile({ path: 'reports' }).catch((e) => e);

    expect(error.message).toBe('Workspace request failed with status 500');
  });

  it('should rename through the storage rename endpoint without overwriting', async () => {
    respond(200, { data: { path: 'archive/q3' } });

    await expect(client.renameFile({ newPath: 'archive/q3', path: 'q3' })).resolves.toEqual({
      path: 'archive/q3',
    });

    const [url, init] = (fetch as any).mock.calls[0];
    expect(url).toBe('http://market.test/api/v1/sandbox/storages/current/rename');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ newPath: 'archive/q3', path: 'q3' });
  });

  it('should surface a taken destination as a 409', async () => {
    respond(409, { error: 'conflict', error_description: 'Destination exists' });

    const error = await client.renameFile({ newPath: 'b', path: 'a' }).catch((e) => e);

    expect(error.status).toBe(409);
  });
});
