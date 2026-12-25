// @vitest-environment node
import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getTestDB } from '../../core/getTestDB';
import { environmentInstances, environments, users, workspaces } from '../../schemas';
import type { NorthCXDatabase } from '../../type';
import { EnvironmentInstanceModel } from '../environmentInstance';

const db: NorthCXDatabase = await getTestDB();

const userId = 'env-instance-user';
const otherUserId = 'env-instance-other';
const workspaceId = 'env-instance-ws';

const model = new EnvironmentInstanceModel(db, userId);
const otherModel = new EnvironmentInstanceModel(db, otherUserId);

/** Every environment needs a unique (userId, workspaceId, name) — randomise it. */
const makeEnv = async (
  overrides: { visibility?: 'private' | 'public'; workspaceId?: string } = {},
) => {
  const [row] = await db
    .insert(environments)
    .values({
      configuration: { sources: [] },
      name: `env-${randomUUID()}`,
      userId,
      ...overrides,
    })
    .returning();
  return row;
};

/** A folder an old conversation is bound to; nothing makes one any more. */
const makeFolder = async (environmentId: string, dir: string, resource = 'r') => {
  const [row] = await db
    .insert(environmentInstances)
    .values({
      configurationSnapshot: { sources: [] },
      environmentId,
      kind: 'sandbox',
      name: dir,
      provider: 'e2b',
      providerResourceId: resource,
      providerScope: 'scope',
      workingDirectory: dir,
    })
    .returning();
  return row;
};

beforeEach(async () => {
  await db.delete(users);
  await db.insert(users).values([{ id: userId }, { id: otherUserId }]);
  await db
    .insert(workspaces)
    .values({ id: workspaceId, name: 'ws', primaryOwnerId: userId, slug: workspaceId });
});

afterEach(async () => {
  await db.delete(environmentInstances);
  await db.delete(environments);
  await db.delete(users);
});

describe('EnvironmentInstanceModel', () => {
  it('finds a personal folder for its owner alone', async () => {
    const env = await makeEnv();
    const row = await makeFolder(env.id, 'work/x');

    await expect(model.findById(row.id)).resolves.toMatchObject({ id: row.id });
    await expect(otherModel.findById(row.id)).resolves.toBeUndefined();
  });

  it('shows a published workspace environment to members while keeping a public agent out of a private one', async () => {
    const publicEnv = await makeEnv({ visibility: 'public', workspaceId });
    const privateEnv = await makeEnv({ visibility: 'private', workspaceId });
    const pubRow = await makeFolder(publicEnv.id, 'work/pub', 'r1');
    const privRow = await makeFolder(privateEnv.id, 'work/priv', 'r2');

    const member = new EnvironmentInstanceModel(db, otherUserId, workspaceId);
    await expect(member.findById(pubRow.id)).resolves.toMatchObject({ id: pubRow.id });
    await expect(member.findById(privRow.id)).resolves.toBeUndefined();

    // A workspace-public agent may read published rows only — never a private one.
    const publicAgent = new EnvironmentInstanceModel(db, userId, workspaceId, 'public');
    await expect(publicAgent.findById(pubRow.id)).resolves.toMatchObject({ id: pubRow.id });
    await expect(publicAgent.findById(privRow.id)).resolves.toBeUndefined();
  });
  it("lists every folder on one drive and marks a member's private one", async () => {
    const publicEnv = await makeEnv({ visibility: 'public', workspaceId });
    const privateEnv = await makeEnv({ visibility: 'private', workspaceId });
    const pub = await makeFolder(publicEnv.id, 'pub');
    const priv = await makeFolder(privateEnv.id, 'priv');
    await makeFolder(publicEnv.id, 'elsewhere', 'other-drive');

    const listed = await new EnvironmentInstanceModel(
      db,
      otherUserId,
      workspaceId,
    ).listStorageDirectories({ provider: 'e2b', providerResourceId: 'r', providerScope: 'scope' });

    expect(listed.sort((a, b) => a.workingDirectory.localeCompare(b.workingDirectory))).toEqual([
      { id: priv.id, isPrivate: true, workingDirectory: 'priv' },
      { id: pub.id, isPrivate: false, workingDirectory: 'pub' },
    ]);
  });
});
