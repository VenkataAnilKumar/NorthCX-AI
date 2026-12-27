// import env
// mock indexedDB to test with dexie
// refs: https://github.com/dumbmatter/fakeIndexedDB#dexie-and-other-indexeddb-api-wrappers
import 'fake-indexeddb/auto';

import * as dotenv from 'dotenv';
import { afterEach, vi } from 'vitest';

dotenv.config();

// The files of a worker share one process (`isolate: false`). A test that fails before it restores
// the clock would leave every later file running on its fake date.
afterEach(() => {
  vi.useRealTimers();
});

// Server-DB mode runs the files of each worker in one shared database, one
// after another, in an order that depends on the worker count.
// `agent_operations.user_id` has no foreign key, so a file's operations outlive
// its users and collide with a later file reusing an id (`op-done`). So each
// file ends with none in the database, whatever its own cleanup did.
if (process.env.TEST_SERVER_DB === '1') {
  const { afterAll } = await import('vitest');

  afterAll(async () => {
    const { getOpenedTestServerDB } = await import('../src/core/getTestDB');
    // A file that never touched the database left nothing behind. Opening it here would create
    // and migrate the worker's database inside this hook's timeout when the file runs first.
    const db = getOpenedTestServerDB();
    if (!db) return;

    const { agentOperations } = await import('../src/schemas');

    // References to operations are `set null` or `cascade`.
    await db.delete(agentOperations);
  });
}
