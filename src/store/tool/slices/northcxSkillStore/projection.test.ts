import { describe, expect, it } from 'vitest';

import {
  createNorthCXSkillLocalIntent,
  mergeNorthCXSkillServers,
  type NorthCXSkillLocalIntent,
  toConnectionReference,
  toReferencedByWorkspaceIds,
} from './projection';
import { type NorthCXSkillServer, NorthCXSkillStatus } from './types';

const tool = (name: string) => ({
  description: `${name} tool`,
  inputSchema: { type: 'object' },
  name,
});

const server = (identifier: string, tools?: NorthCXSkillServer['tools']): NorthCXSkillServer => ({
  identifier,
  isConnected: true,
  name: identifier,
  status: NorthCXSkillStatus.CONNECTED,
  ...(tools ? { tools } : {}),
});

describe('mergeNorthCXSkillServers', () => {
  it('keeps a confirmed row’s tools when the response carries none', () => {
    const confirmed = [server('linear', [tool('createIssue')])];

    const merged = mergeNorthCXSkillServers(
      [server('linear')],
      createNorthCXSkillLocalIntent(),
      confirmed,
    );

    expect(merged).toHaveLength(1);
    expect(merged[0].tools).toEqual([tool('createIssue')]);
  });

  it('lets a fresh catalog replace the cached one', () => {
    const confirmed = [server('linear', [tool('createIssue')])];

    const merged = mergeNorthCXSkillServers(
      [server('linear', [tool('listIssues')])],
      createNorthCXSkillLocalIntent(),
      confirmed,
    );

    expect(merged[0].tools).toEqual([tool('listIssues')]);
  });

  it('does not attach cached tools to a provider the response no longer lists', () => {
    const confirmed = [server('linear', [tool('createIssue')])];

    const merged = mergeNorthCXSkillServers([], createNorthCXSkillLocalIntent(), confirmed);

    expect(merged).toEqual([]);
  });

  it('keeps the response reference when there is no cached catalog', () => {
    const incoming = [server('linear')];

    const merged = mergeNorthCXSkillServers(incoming, createNorthCXSkillLocalIntent(), []);

    expect(merged).toBe(incoming);
  });

  it('carries cached tools onto a pending add and still settles the intent', () => {
    const intent: NorthCXSkillLocalIntent = createNorthCXSkillLocalIntent();
    intent.added.set('github', server('github'));

    // The response does not list the just-connected provider yet, and it also
    // drops the tools of the provider it does list.
    const merged = mergeNorthCXSkillServers([server('linear')], intent, [
      server('linear', [tool('createIssue')]),
      server('github', [tool('listIssues')]),
    ]);

    expect(merged.map((s) => s.identifier)).toEqual(['linear', 'github']);
    expect(merged[0].tools).toEqual([tool('createIssue')]);
    expect(merged[1].tools).toEqual([tool('listIssues')]);

    // Once the response echoes `github`, the pending add settles.
    const settled: NorthCXSkillLocalIntent = createNorthCXSkillLocalIntent();
    settled.added.set('github', server('github'));
    mergeNorthCXSkillServers([server('linear'), server('github')], settled, []);

    expect(settled.added.size).toBe(0);
  });
});

describe('connection scope fields', () => {
  it('should read the member a workspace borrows an authorization from', () => {
    expect(
      toConnectionReference({
        reference: { sourceAccountId: 7, sourceDisplayName: 'Owner', sourceUserId: 'user_1' },
      }),
    ).toEqual({ sourceDisplayName: 'Owner', sourceUserId: 'user_1' });
    expect(toConnectionReference({ reference: { sourceUserId: 'user_1' } })).toEqual({
      sourceDisplayName: null,
      sourceUserId: 'user_1',
    });
  });

  it('should treat connections from an older market as the scope own', () => {
    expect(toConnectionReference({ providerId: 'github' })).toBeUndefined();
    expect(toConnectionReference({ reference: null })).toBeUndefined();
    expect(toConnectionReference(undefined)).toBeUndefined();
    expect(toReferencedByWorkspaceIds({ providerId: 'github' })).toBeUndefined();
  });

  it('should list the workspaces using a personal authorization only when there are some', () => {
    expect(toReferencedByWorkspaceIds({ referencedByWorkspaceIds: ['wks_1', 'wks_2'] })).toEqual([
      'wks_1',
      'wks_2',
    ]);
    expect(toReferencedByWorkspaceIds({ referencedByWorkspaceIds: [] })).toBeUndefined();
  });
});

describe('mergeNorthCXSkillServers with a replaced borrowed authorization', () => {
  const borrowed: NorthCXSkillServer = {
    identifier: 'github',
    isConnected: true,
    name: 'GitHub',
    reference: { sourceDisplayName: 'Owner', sourceUserId: 'user_owner' },
    status: NorthCXSkillStatus.CONNECTED,
  };
  const own: NorthCXSkillServer = { ...borrowed, reference: undefined };

  it('should not let a stale borrowed row settle the workspace own authorization', () => {
    const intent = createNorthCXSkillLocalIntent();
    intent.added.set('github', own);

    const merged = mergeNorthCXSkillServers([borrowed], intent);

    expect(merged).toEqual([own]);
    expect(intent.added.has('github')).toBe(true);
  });

  it('should settle once the response reflects the replacement', () => {
    const intent = createNorthCXSkillLocalIntent();
    intent.added.set('github', own);

    const merged = mergeNorthCXSkillServers([own], intent);

    expect(merged).toEqual([own]);
    expect(intent.added.size).toBe(0);
  });
});
