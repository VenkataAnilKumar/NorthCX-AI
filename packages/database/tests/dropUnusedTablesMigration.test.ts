// @vitest-environment node
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite/vector';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import journal from '../migrations/meta/_journal.json';
import * as schema from '../src/schemas';

const migrationsFolder = path.join(__dirname, '../migrations');
const tag = '0257_drop_unused_tables';

/** The migrations as an install had them before this one. */
const previousMigrations = async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'northcx-drop-tables-'));
  await mkdir(path.join(folder, 'meta'));
  const entries = journal.entries.slice(
    0,
    journal.entries.findIndex((entry) => entry.tag === tag),
  );
  await writeFile(path.join(folder, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  await Promise.all(
    entries.map((entry) =>
      copyFile(
        path.join(migrationsFolder, `${entry.tag}.sql`),
        path.join(folder, `${entry.tag}.sql`),
      ),
    ),
  );
  return folder;
};

describe('0257_drop_unused_tables on an install that used the old features', () => {
  const client = new PGlite({ extensions: { vector } });
  let folder: string;
  const rows = async (query: string) => (await client.query<any>(query)).rows;

  beforeAll(async () => {
    folder = await previousMigrations();
    const db = drizzle({ client });
    await migrate(db, { migrationsFolder: folder });
    await client.exec(`
      INSERT INTO users (id) VALUES ('u1');
      INSERT INTO agents (id, user_id) VALUES ('a1', 'u1');
      INSERT INTO projects (id, identifier, name, user_id, visibility, coordinator_agent_id)
        VALUES ('p1', 'OLD', 'Old private project', 'u1', 'private', 'a1');
      INSERT INTO devices (device_id, identity_source, user_id) VALUES ('d1', 'fallback', 'u1');
      INSERT INTO project_working_directories (project_id, device_id, name, path)
        SELECT 'p1', id, 'code', '/code' FROM devices;
      INSERT INTO topics (id, title, user_id, project_id, project_working_directory_id)
        SELECT 't1', 'Kept conversation', 'u1', 'p1', id FROM project_working_directories;
      INSERT INTO agent_cron_jobs (id, agent_id, user_id, content, cron_pattern)
        VALUES ('c1', 'a1', 'u1', 'daily', '0 9 * * *');
      INSERT INTO briefs (id, user_id, type, title, summary, cron_job_id)
        VALUES ('b1', 'u1', 'result', 'Kept brief', 'Summary', 'c1');
      INSERT INTO channels (id, title, user_id) VALUES ('ch1', 'Old channel', 'u1');
      INSERT INTO trash_items (resource_type, resource_id, user_id, deleted_at, expires_at)
        VALUES ('channel', 'ch1', 'u1', now(), now()), ('topic', 't1', 'u1', now(), now());
    `);
    await migrate(db, { migrationsFolder });
  }, 180_000);

  afterAll(async () => {
    await client.close();
    await rm(folder, { force: true, recursive: true });
  });

  it('leaves exactly the tables the code still defines', async () => {
    const defined = Object.values(schema)
      .filter((value) => value instanceof PgTable)
      .map((table) => getTableConfig(table).name);
    const present = await rows(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    expect(present.map((row) => row.table_name).sort()).toEqual([...new Set(defined)].sort());
  });

  it('keeps the rows that pointed at a deleted table', async () => {
    expect(await rows('SELECT id, title FROM briefs')).toEqual([{ id: 'b1', title: 'Kept brief' }]);
    expect(await rows('SELECT id, project_id FROM topics')).toEqual([
      { id: 't1', project_id: 'p1' },
    ]);
  });

  it('keeps a private project, so its conversations stay private', async () => {
    expect(await rows('SELECT id, visibility FROM projects')).toEqual([
      { id: 'p1', visibility: 'private' },
    ]);
  });

  it('empties the bin of content that no longer exists, and of nothing else', async () => {
    expect(await rows('SELECT resource_type FROM trash_items')).toEqual([
      { resource_type: 'topic' },
    ]);
  });
});
