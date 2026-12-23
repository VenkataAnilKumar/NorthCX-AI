// @vitest-environment node
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getTestDB } from '../../core/getTestDB';
import { agentAccounts, agents, users, workspaces } from '../../schemas';
import type { NorthCXDatabase } from '../../type';
import { AgentAccountModel } from '../agentAccount';

const serverDB: NorthCXDatabase = await getTestDB();

const userId = 'agent-account-test-user-id';
const userId2 = 'agent-account-test-user-id-2';
const agentId = 'agent-account-test-agent-id';
const agentId2 = 'agent-account-test-agent-id-2';

const mockGateKeeper = {
  decrypt: vi.fn(async (ciphertext: string) => ({ plaintext: ciphertext })),
  encrypt: vi.fn(async (plaintext: string) => plaintext),
};

beforeEach(async () => {
  await serverDB.delete(users);
  await serverDB.insert(users).values([{ id: userId }, { id: userId2 }]);
  await serverDB.insert(agents).values([
    { id: agentId, userId },
    { id: agentId2, userId: userId2 },
  ]);
});

afterEach(async () => {
  await serverDB.delete(agentAccounts);
  await serverDB.delete(agents);
  await serverDB.delete(users);
  vi.clearAllMocks();
});

const seedWorkspace = async (id: string) => {
  await serverDB
    .insert(workspaces)
    .values({ id, name: id, primaryOwnerId: userId, slug: id })
    .onConflictDoNothing();

  return id;
};

/** A minimal mail account, with per-test identifier overrides. */
const mailAccount = (identifier = 'agent@mail.example.com') => ({
  agentId,
  capabilities: { receive: true, send: true },
  identifier,
  kind: 'mail' as const,
  provider: 'agent-mail',
});

describe('AgentAccountModel credential discipline', () => {
  it('returns hasCredential but never the ciphertext', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);

    const created = await model.create({
      ...mailAccount('discipline@mail.example.com'),
      credential: { webhookSecret: 'whsec_abc' },
    });

    expect(created.hasCredential).toBe(true);
    expect(created).not.toHaveProperty('credentials');

    const listed = await model.query({ agentId });
    expect(listed[0].hasCredential).toBe(true);
    expect(listed[0]).not.toHaveProperty('credentials');

    const found = await model.findById(created.id);
    expect(found!.hasCredential).toBe(true);
    expect(found).not.toHaveProperty('credentials');
  });

  it('stores the credential as ciphertext through the gatekeeper', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);

    await model.create({
      ...mailAccount('cipher@mail.example.com'),
      credential: { webhookSecret: 'whsec_abc' },
    });

    expect(mockGateKeeper.encrypt).toHaveBeenCalledWith(
      JSON.stringify({ webhookSecret: 'whsec_abc' }),
    );
  });

  it('refuses to store a credential without a gatekeeper, with an actionable message', async () => {
    const model = new AgentAccountModel(serverDB, userId);

    await expect(
      model.create({ ...mailAccount('nogk@mail.example.com'), credential: { webhookSecret: 'x' } }),
    ).rejects.toThrow(/needs a gatekeeper to store credentials/);
  });

  it('exposes the credential only through getCredential', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const created = await model.create({
      ...mailAccount('getcred@mail.example.com'),
      credential: { apiKey: 'am_123' },
    });

    await expect(model.getCredential(created.id)).resolves.toEqual({ apiKey: 'am_123' });
  });

  it('returns null from getCredential for an account without one', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const created = await model.create(mailAccount('nocred@mail.example.com'));

    expect(created.hasCredential).toBe(false);
    await expect(model.getCredential(created.id)).resolves.toBeNull();
  });

  it('stamps rotatedAt and replaces the secret on setCredential', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const created = await model.create({
      ...mailAccount('rotate@mail.example.com'),
      credential: { apiKey: 'am_old' },
    });

    await model.setCredential(created.id, { apiKey: 'am_new' }, { masked: '•••• new' });

    const found = await model.findById(created.id);
    expect(found!.credentialHint).toMatchObject({ masked: '•••• new' });
    expect(found!.credentialHint?.rotatedAt).toBeTruthy();
    await expect(model.getCredential(created.id)).resolves.toEqual({ apiKey: 'am_new' });
  });

  it('purges the credential when revoking, unless asked to keep it', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const purged = await model.create({
      ...mailAccount('revoke-purge@mail.example.com'),
      credential: { apiKey: 'am_1' },
    });
    const kept = await model.create({
      ...mailAccount('revoke-keep@mail.example.com'),
      credential: { apiKey: 'am_2' },
    });

    await model.revoke(purged.id);
    await model.revoke(kept.id, { purgeCredential: false });

    const purgedRow = await model.findById(purged.id);
    expect(purgedRow!.status).toBe('revoked');
    expect(purgedRow!.revokedAt).toBeTruthy();
    expect(purgedRow!.hasCredential).toBe(false);
    expect(purgedRow!.credentialHint).toBeNull();

    const keptRow = await model.findById(kept.id);
    expect(keptRow!.status).toBe('revoked');
    expect(keptRow!.hasCredential).toBe(true);
  });
});

describe('AgentAccountModel workspace isolation by agent visibility', () => {
  const workspaceId = 'agent-account-visibility-ws';
  const privateAgentId = 'agent-account-private-ws-agent';
  const publicAgentId = 'agent-account-public-ws-agent';

  beforeEach(async () => {
    await seedWorkspace(workspaceId);
    await serverDB.insert(agents).values([
      { id: privateAgentId, userId, visibility: 'private', workspaceId },
      { id: publicAgentId, userId, visibility: 'public', workspaceId },
    ]);
  });

  /** user1 owns both agents; user2 is a fellow member of the same workspace. */
  const seedAccounts = async () => {
    const owner = new AgentAccountModel(serverDB, userId, mockGateKeeper, workspaceId);
    const privateAccount = await owner.create({
      ...mailAccount('private-agent@mail.example.com'),
      agentId: privateAgentId,
      credential: { webhookSecret: 'whsec_private' },
    });
    const publicAccount = await owner.create({
      ...mailAccount('public-agent@mail.example.com'),
      agentId: publicAgentId,
    });

    return { owner, privateAccount, publicAccount };
  };

  it('hides a private agent account from another workspace member', async () => {
    const { owner, privateAccount, publicAccount } = await seedAccounts();
    const member = new AgentAccountModel(serverDB, userId2, mockGateKeeper, workspaceId);

    expect(await member.findById(privateAccount.id)).toBeUndefined();
    expect(await member.getCredential(privateAccount.id)).toBeNull();
    expect((await member.query()).map((a) => a.id)).toEqual([publicAccount.id]);
    expect(await member.query({ agentId: privateAgentId })).toHaveLength(0);

    // The owner still sees both.
    expect(await owner.query()).toHaveLength(2);
  });

  it('refuses a member update / setCredential / revoke on a private agent account', async () => {
    const { owner, privateAccount } = await seedAccounts();
    const member = new AgentAccountModel(serverDB, userId2, mockGateKeeper, workspaceId);

    expect(await member.update(privateAccount.id, { displayName: 'hijacked' })).toBeUndefined();
    expect(await member.setCredential(privateAccount.id, { webhookSecret: 'x' })).toBeUndefined();
    expect(await member.revoke(privateAccount.id)).toBeUndefined();

    const intact = await owner.findById(privateAccount.id);
    expect(intact).toMatchObject({
      displayName: null,
      hasCredential: true,
      status: 'provisioning',
    });
    expect(await owner.getCredential(privateAccount.id)).toEqual({
      webhookSecret: 'whsec_private',
    });
  });

  it('lets a member use the account of a public agent', async () => {
    const { publicAccount } = await seedAccounts();
    const member = new AgentAccountModel(serverDB, userId2, mockGateKeeper, workspaceId);

    expect(await member.findById(publicAccount.id)).toMatchObject({ id: publicAccount.id });
    expect(await member.update(publicAccount.id, { displayName: 'shared' })).toBe(publicAccount.id);
  });
});

describe('AgentAccountModel scope and writes', () => {
  it("starts with empty settings and returns the owner's settings once written", async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const created = await model.create(mailAccount());

    expect(created.settings).toEqual({});
    expect((await model.findById(created.id))?.settings).toEqual({});

    const settings = {
      wake: { digestMinutes: 30, mode: 'on' as const, wakeSenders: ['@example.com'] },
    };
    await expect(model.update(created.id, { settings })).resolves.toBe(created.id);
    expect((await model.findById(created.id))?.settings).toEqual(settings);
    expect((await model.query({ agentId }))[0]?.settings).toEqual(settings);
  });

  it('does not expose another user account', async () => {
    const model1 = new AgentAccountModel(serverDB, userId);
    const model2 = new AgentAccountModel(serverDB, userId2);

    const created = await model1.create(mailAccount('private@mail.example.com'));

    expect(await model2.findById(created.id)).toBeUndefined();
    expect(await model2.query()).toHaveLength(0);
  });

  it('does not let another user patch or revoke an account', async () => {
    const model1 = new AgentAccountModel(serverDB, userId);
    const model2 = new AgentAccountModel(serverDB, userId2);
    const created = await model1.create(mailAccount('iso@mail.example.com'));

    await model2.update(created.id, { displayName: 'hijacked' });
    await model2.revoke(created.id);

    const found = await model1.findById(created.id);
    expect(found!.displayName).toBeNull();
    expect(found!.status).toBe('provisioning');
  });

  it('resolves an account from the routing key across every scope', async () => {
    const workspaceId = await seedWorkspace('agent-account-routing-ws');
    const inWorkspace = new AgentAccountModel(serverDB, userId, undefined, workspaceId);
    await inWorkspace.create(mailAccount('routing@mail.example.com'));

    // Personal scope cannot see it…
    const personal = new AgentAccountModel(serverDB, userId);
    expect(await personal.query()).toHaveLength(0);

    // …but an inbound webhook resolves it by (provider, identifier).
    const route = await AgentAccountModel.findByRoutingKey(
      serverDB,
      'agent-mail',
      'routing@mail.example.com',
    );
    expect(route?.workspaceId).toBe(workspaceId);
    expect(route?.hasCredential).toBe(false);
  });

  it('routes a rebound handle to the live account, never the revoked one', async () => {
    const original = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const revoked = await original.create({
      ...mailAccount('rebind@mail.example.com'),
      credential: { webhookSecret: 'whsec_old_owner' },
    });
    // Keep the old credential so a wrong resolution would verify with it.
    await original.revoke(revoked.id, { purgeCredential: false });

    const replacement = new AgentAccountModel(serverDB, userId2, mockGateKeeper);
    const live = await replacement.create({
      ...mailAccount('rebind@mail.example.com'),
      agentId: agentId2,
      credential: { webhookSecret: 'whsec_new_owner' },
    });

    const route = await AgentAccountModel.findByRoutingKey(
      serverDB,
      'agent-mail',
      'rebind@mail.example.com',
    );
    expect(route?.id).toBe(live.id);

    const inbound = await AgentAccountModel.findForInboundVerification(
      serverDB,
      'agent-mail',
      'rebind@mail.example.com',
      mockGateKeeper,
    );
    expect(inbound?.view.id).toBe(live.id);
    expect(inbound?.credential).toEqual({ webhookSecret: 'whsec_new_owner' });
  });

  it('does not route a revoked handle that nothing has rebound', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const created = await model.create(mailAccount('released@mail.example.com'));
    await model.revoke(created.id);

    expect(
      await AgentAccountModel.findByRoutingKey(serverDB, 'agent-mail', 'released@mail.example.com'),
    ).toBeUndefined();
  });

  it('decrypts for inbound signature verification, and only with a gatekeeper', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    await model.create({
      ...mailAccount('verify@mail.example.com'),
      credential: { webhookSecret: 'whsec_verify' },
    });

    const withGatekeeper = await AgentAccountModel.findForInboundVerification(
      serverDB,
      'agent-mail',
      'verify@mail.example.com',
      mockGateKeeper,
    );
    expect(withGatekeeper?.credential).toEqual({ webhookSecret: 'whsec_verify' });

    const withoutGatekeeper = await AgentAccountModel.findForInboundVerification(
      serverDB,
      'agent-mail',
      'verify@mail.example.com',
    );
    expect(withoutGatekeeper).toBeUndefined();
  });

  it('stops routing inbound once an account is released', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const created = await model.create({
      ...mailAccount('released@mail.example.com'),
      credential: { webhookSecret: 'whsec_released' },
    });

    // Live: the webhook resolves the account and can decrypt its credential.
    await expect(
      AgentAccountModel.findForInboundVerification(
        serverDB,
        'agent-mail',
        'released@mail.example.com',
        mockGateKeeper,
      ),
    ).resolves.toMatchObject({ credential: { webhookSecret: 'whsec_released' } });

    await model.revoke(created.id);

    // Released: a delivery addressed to the same handle must no longer resolve.
    // Revocation that stops sending but keeps receiving is not a release.
    await expect(
      AgentAccountModel.findForInboundVerification(
        serverDB,
        'agent-mail',
        'released@mail.example.com',
        mockGateKeeper,
      ),
    ).resolves.toBeUndefined();
  });

  it('stops routing inbound while an account is suspended', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    await model.create({ ...mailAccount('suspended@mail.example.com'), status: 'suspended' });

    await expect(
      AgentAccountModel.findForInboundVerification(
        serverDB,
        'agent-mail',
        'suspended@mail.example.com',
      ),
    ).resolves.toBeUndefined();
  });

  it('leaves suspended and revoked accounts out of a live-only query', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const active = await model.create({
      ...mailAccount('live@mail.example.com'),
      status: 'active',
    });
    await model.create({ ...mailAccount('paused@mail.example.com'), status: 'suspended' });
    const revoked = await model.create(mailAccount('gone@mail.example.com'));

    await model.revoke(revoked.id);

    const live = await model.query({ agentId, liveOnly: true });
    expect(live.map((account) => account.id)).toEqual([active.id]);
  });

  it('leaves a retired-kind account out of a live-only query but keeps it revocable', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const mail = await model.create({ ...mailAccount('kept@mail.example.com'), status: 'active' });
    // A row written before the agent-owned phone was retired: still `active`,
    // but its provider (linq) is no longer registered.
    const legacy = await model.create({
      ...mailAccount('+15550002222'),
      // The cast is the write-side half of the same split: the column stores
      // every persisted kind, while the writable type only admits the kinds the
      // product still opens. This row predates the retirement.
      kind: 'phone' as any,
      provider: 'linq',
      status: 'active',
    });

    const live = await model.query({ agentId, liveOnly: true });
    expect(live.map((account) => account.id)).toEqual([mail.id]);

    const all = await model.query({ agentId });
    expect(all.map((account) => account.id)).toContain(legacy.id);
    // The read has to report the kind the row actually carries: the Identity
    // list keys its icon off it and the OpenAPI response admits it.
    expect(all.find((account) => account.id === legacy.id)?.kind).toBe('phone');
    await model.revoke(legacy.id);
    expect((await model.findById(legacy.id))?.status).toBe('revoked');
  });

  it('keeps one account per (agent, kind, provider, identifier)', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    await model.create(mailAccount('dupe@mail.example.com'));

    await expect(model.create(mailAccount('dupe@mail.example.com'))).rejects.toThrow();
  });
});

describe('AgentAccountModel schema invariants', () => {
  it('gets a database-generated uuid id, not a prefixed nanoid', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const created = await model.create(mailAccount('uuid@mail.example.com'));

    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('requires capabilities to be stated instead of silently defaulting to "does nothing"', async () => {
    // The column is NOT NULL with no default on purpose: a producer that cannot
    // say what the account does has not finished provisioning it, and a silent
    // `{ receive: false, send: false }` would install a dead account that looks
    // healthy. Insert without the column and let the database refuse the row —
    // if a default is ever reintroduced, this insert starts succeeding.
    await expect(
      serverDB.execute(
        sql`INSERT INTO agent_accounts (agent_id, user_id, kind, identifier, provider)
            VALUES (${agentId}, ${userId}, 'mail', 'nocaps@mail.example.com', 'agent-mail')`,
      ),
    ).rejects.toThrow();
  });
});

describe('AgentAccountModel query filters', () => {
  it('narrows by kind and provider within the caller scope', async () => {
    const model = new AgentAccountModel(serverDB, userId, mockGateKeeper);

    await model.create({
      ...mailAccount('filter-mail@mail.example.com'),
      credential: { webhookSecret: 'whsec_filter' },
    });
    await model.create({
      ...mailAccount('filter-service'),
      capabilities: { receive: true, send: true },
      kind: 'service',
      provider: 'agent-service',
    });

    expect((await model.query({ kind: 'mail' })).map((a) => a.identifier)).toEqual([
      'filter-mail@mail.example.com',
    ]);
    expect((await model.query({ provider: 'agent-service' })).map((a) => a.kind)).toEqual([
      'service',
    ]);
    expect(await model.query({ kind: 'wallet' })).toHaveLength(0);
  });
});

describe('AgentAccountModel credential read discipline', () => {
  it('refuses to decrypt a stored credential without a gatekeeper, with an actionable message', async () => {
    const writing = new AgentAccountModel(serverDB, userId, mockGateKeeper);
    const created = await writing.create({
      ...mailAccount('read-nogk@mail.example.com'),
      credential: { webhookSecret: 'whsec_read' },
    });

    const reading = new AgentAccountModel(serverDB, userId);
    await expect(reading.getCredential(created.id)).rejects.toThrow(
      /needs a gatekeeper to read credentials/,
    );
  });
});

describe('AgentAccountModel.findForInboundVerification', () => {
  it('returns undefined when no live account matches the routing key', async () => {
    expect(
      await AgentAccountModel.findForInboundVerification(
        serverDB,
        'agent-mail',
        'nobody@mail.example.com',
      ),
    ).toBeUndefined();
  });

  it('reports a null credential for an account that never stored one', async () => {
    const model = new AgentAccountModel(serverDB, userId);
    const created = await model.create(mailAccount('no-cred-inbound@mail.example.com'));

    const inbound = await AgentAccountModel.findForInboundVerification(
      serverDB,
      'agent-mail',
      'no-cred-inbound@mail.example.com',
      mockGateKeeper,
    );

    expect(inbound?.view.id).toBe(created.id);
    expect(inbound?.credential).toBeNull();
  });
});

describe('AgentAccountModel.findByIdUnscoped', () => {
  it('resolves an account by id without a user scope, and nothing for an unknown id', async () => {
    const created = await new AgentAccountModel(serverDB, userId).create(
      mailAccount('unscoped@mail.example.com'),
    );

    // The inbound edge learns the id from a verified routing key; it has no caller yet.
    expect(await AgentAccountModel.findByIdUnscoped(serverDB, created.id)).toMatchObject({
      agentId,
      id: created.id,
      identifier: 'unscoped@mail.example.com',
      userId,
    });
    expect(
      await AgentAccountModel.findByIdUnscoped(serverDB, '00000000-0000-0000-0000-000000000000'),
    ).toBeUndefined();
  });
});
