import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const migration = readFileSync(
  join(__dirname, '../../migrations/0256_northcx_names.sql'),
  'utf8',
).replaceAll('--> statement-breakpoint', '');

/** Only the columns the migration treats differently, so the names it changes stay easy to read. */
describe('0256_northcx_names', () => {
  const client = new PGlite();
  const row = async (table: string) => (await client.query<any>(`SELECT * FROM ${table}`)).rows[0];

  beforeAll(async () => {
    await client.exec(`
      CREATE TABLE push_tokens (app text DEFAULT 'lobehub' NOT NULL);
      CREATE TABLE messages (content text, provider text, tools jsonb, metadata jsonb);
      CREATE TABLE message_plugins (identifier text, api_name text);
      CREATE TABLE agents (avatar text, title text, plugins jsonb);
      CREATE TABLE oidc_grants (client_id text);
      INSERT INTO push_tokens VALUES ('lobehub');
      INSERT INTO messages VALUES (
        'I moved from lobe-chat. <lobeArtifact id="1"><lobe-card></lobe-card></lobeArtifact> <lobe-a2ui>',
        'lobehub',
        '[{"identifier": "lobe-agent"}, {"identifier": "lobe-a2ui"}, {"name": "lobe-task____create"}]',
        '{"source": "lobehub", "note": "lobehub"}'
      );
      INSERT INTO message_plugins VALUES ('lobe-local-system', 'run');
      INSERT INTO agents VALUES (
        'https://chat-cloud.lobeobjects.space/dc/a.webp',
        'lobe-local-system',
        '["lobehub", {"mode": "auto", "identifier": "lobehub-cli"}]'
      );
      INSERT INTO oidc_grants VALUES ('lobehub-cli');
    `);
    await client.exec(migration);
    // A second run must find nothing left to change
    await client.exec(migration);
  }, 30_000);

  afterAll(() => client.close());

  it('renames message tags and leaves other words alone', async () => {
    expect((await row('messages')).content).toBe(
      'I moved from lobe-chat. <northcxArtifact id="1"><northcx-card></northcx-card></northcxArtifact> <lobe-a2ui>',
    );
  });

  it('renames tool, skill and provider ids', async () => {
    expect(await row('messages')).toMatchObject({
      metadata: { note: 'lobehub', source: 'northcx' },
      provider: 'northcx',
      tools: [
        { identifier: 'northcx-agent' },
        { identifier: 'lobe-a2ui' },
        { name: 'northcx-task____create' },
      ],
    });
    expect((await row('message_plugins')).identifier).toBe('northcx-local-system');
    expect((await row('agents')).plugins).toEqual([
      'northcx-app',
      { identifier: 'northcx-cli', mode: 'auto' },
    ]);
  });

  it('gives an agent with a remote picture a local one and keeps its title', async () => {
    expect(await row('agents')).toMatchObject({
      avatar: '/avatars/agents/support.png',
      title: 'lobe-local-system',
    });
  });

  it('renames the push app and its default, and leaves sign-in tables alone', async () => {
    expect((await row('push_tokens')).app).toBe('northcx');
    await client.exec('DELETE FROM push_tokens; INSERT INTO push_tokens DEFAULT VALUES');
    expect((await row('push_tokens')).app).toBe('northcx');
    expect((await row('oidc_grants')).client_id).toBe('lobehub-cli');
  });
});
