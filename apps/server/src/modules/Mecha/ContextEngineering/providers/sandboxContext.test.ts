// @vitest-environment node
import type { SandboxContextSnapshot } from '@northcx/agent-runtime';
import { CloudSandboxIdentifier } from '@northcx/builtin-tool-cloud-sandbox';
import { gatherContextFacts } from '@northcx/mecha';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyUploadedFiles,
  chooseSandboxContextBase,
  createSandboxContextResolver,
  formatSandboxChanges,
  sandboxChangesByMessage,
} from './sandboxContext';

const { redisGet, redisSet } = vi.hoisted(() => ({ redisGet: vi.fn(), redisSet: vi.fn() }));

vi.mock('@/server/services/redis', () => ({
  redisService: { sandboxContext: { get: redisGet, set: redisSet } },
}));

const TTL = 5 * 60 * 1000;
const at = (minute: number) => `2026-12-01T10:${String(minute).padStart(2, '0')}:00.000Z`;
const now = new Date(at(30));
const report = { name: 'report.csv', size: 10 };

const snapshot = (overrides: Partial<SandboxContextSnapshot> = {}): SandboxContextSnapshot => ({
  takenAt: at(0),
  uploadedFiles: { notes: [], value: [report] },
  ...overrides,
});

describe('chooseSandboxContextBase', () => {
  const turn2 = [
    { createdAt: at(0), id: 'u1', role: 'user' },
    { createdAt: at(1), id: 'a1', role: 'assistant' },
    { createdAt: at(3), id: 'u2', role: 'user' },
  ];

  it('reuses the snapshot the run pinned', () => {
    const pinned = snapshot();
    expect(chooseSandboxContextBase({ cacheTtlMs: TTL, messages: turn2, now, pinned })).toEqual({
      pin: false,
      snapshot: pinned,
    });
  });

  it('continues the stored snapshot on a warm turn, noting on its user message', () => {
    const stored = snapshot();
    expect(chooseSandboxContextBase({ cacheTtlMs: TTL, messages: turn2, now, stored })).toEqual({
      continuingOn: 'u2',
      pin: true,
      snapshot: stored,
    });
  });

  it('takes a fresh snapshot after a cold gap', () => {
    const cold = [...turn2.slice(0, 2), { createdAt: at(20), id: 'u2', role: 'user' }];
    expect(
      chooseSandboxContextBase({ cacheTtlMs: TTL, messages: cold, now, stored: snapshot() }),
    ).toEqual({ pin: true, snapshot: { takenAt: now.toISOString() } });
  });

  it('takes a fresh snapshot when the stored one has a malformed fact', () => {
    const stored = { takenAt: at(0), uploadedFiles: { value: [report] } };
    expect(chooseSandboxContextBase({ cacheTtlMs: TTL, messages: turn2, now, stored })).toEqual({
      pin: true,
      snapshot: { takenAt: now.toISOString() },
    });
  });

  it('takes a fresh snapshot after a history compression, even mid-run', () => {
    const compressed = [...turn2, { id: 'c1', role: 'compressedGroup' }];
    expect(
      chooseSandboxContextBase({ cacheTtlMs: TTL, messages: compressed, now, pinned: snapshot() }),
    ).toEqual({ pin: true, snapshot: { compressionId: 'c1', takenAt: now.toISOString() } });
  });
});

describe('applyUploadedFiles', () => {
  const visibleIds = new Set(['u1', 'u2']);

  it('adds a list the snapshot has not seen, rendering it live', () => {
    const applied = applyUploadedFiles({ takenAt: at(0) }, [report], { visibleIds });
    expect(applied.rendered).toEqual([report]);
    expect(applied.snapshot.uploadedFiles).toEqual({ notes: [], value: [report] });
    expect(applied.tail).toBeUndefined();
  });

  it('keeps the snapshot value and sends the change to the tail mid-run', () => {
    const start = snapshot();
    const applied = applyUploadedFiles(start, [], { visibleIds });
    expect(applied.rendered).toEqual([report]);
    expect(applied.snapshot).toBe(start);
    expect(applied.tail).toEqual({ value: [] });
  });

  it('notes the change on the continuing turn instead of the tail', () => {
    const applied = applyUploadedFiles(snapshot(), [], { continuingOn: 'u2', visibleIds });
    expect(applied.rendered).toEqual([report]);
    expect(applied.snapshot.uploadedFiles?.notes).toEqual([{ messageId: 'u2', value: [] }]);
    expect(applied.tail).toBeUndefined();
  });

  it('does not repeat a change an earlier visible note already states', () => {
    const start = snapshot({
      uploadedFiles: { notes: [{ messageId: 'u1', value: [] }], value: [report] },
    });
    const applied = applyUploadedFiles(start, [], { continuingOn: 'u2', visibleIds });
    expect(applied.snapshot).toBe(start);
    expect(applied.tail).toBeUndefined();
  });

  it('ignores a reordered file list', () => {
    const other = { name: 'a.txt' };
    const start = snapshot({ uploadedFiles: { notes: [], value: [report, other] } });
    expect(applyUploadedFiles(start, [other, report], { visibleIds }).tail).toBeUndefined();
  });

  it('ignores a reordered file list with repeated names', () => {
    const small = { name: 'image.png', size: 1 };
    const large = { name: 'image.png', size: 2 };
    const start = snapshot({ uploadedFiles: { notes: [], value: [small, large] } });
    expect(applyUploadedFiles(start, [large, small], { visibleIds }).tail).toBeUndefined();
  });
});

describe('sandboxChangesByMessage', () => {
  it('renders the files noted on a message', () => {
    const notes = sandboxChangesByMessage(
      snapshot({ uploadedFiles: { notes: [{ messageId: 'u2', value: [report] }], value: [] } }),
    );
    expect(Object.keys(notes!)).toEqual(['u2']);
    expect(notes!.u2).toContain('/mnt/data/report.csv');
  });

  it('says when every uploaded file is gone', () => {
    expect(formatSandboxChanges([])).toContain('No user-uploaded files');
  });
});

describe('createSandboxContextResolver', () => {
  const request = {
    agent: {},
    enabledToolIds: [CloudSandboxIdentifier],
    messages: [],
    topicId: 't1',
  };
  const messages = [{ createdAt: at(0), id: 'u1', role: 'user' }];

  beforeEach(() => {
    vi.clearAllMocks();
    redisGet.mockResolvedValue(undefined);
    redisSet.mockResolvedValue(undefined);
  });

  const step = async ({
    files,
    messages: turnMessages = messages,
    pinned,
  }: {
    files: { name: string; size?: number; url?: string }[];
    messages?: typeof messages;
    pinned?: SandboxContextSnapshot;
  }) => {
    const bindSandboxContext = vi.fn();
    const resolver = createSandboxContextResolver({
      agentId: 'agent-1',
      ctx: { bindSandboxContext } as never,
      now,
      state: { binding: pinned && { sandboxContext: pinned }, origin: { topicId: 't1' } } as never,
      turn: { cacheTtlMs: TTL, messages: turnMessages },
    });
    const facts = await gatherContextFacts(
      request as never,
      resolver.wrap({ listSandboxFiles: async () => files }),
    );
    return { bindSandboxContext, facts, outcome: await resolver.finish() };
  };

  it('pins and stores the snapshot on the first step', async () => {
    const { bindSandboxContext } = await step({ files: [report] });
    const pinned = bindSandboxContext.mock.calls[0][0];
    expect(pinned.uploadedFiles).toEqual({ notes: [], value: [report] });
    expect(redisSet).toHaveBeenCalledWith({ agentId: 'agent-1', topicId: 't1' }, pinned);
  });

  it('keeps the system-prompt list when a file is uploaded mid-run', async () => {
    const first = await step({ files: [] });
    const pinned = first.bindSandboxContext.mock.calls[0][0];

    const second = await step({ files: [report], pinned });
    expect(second.facts.variables.sandbox_uploaded_files).toBe('');
    expect(second.bindSandboxContext).not.toHaveBeenCalled();
    expect(redisGet).toHaveBeenCalledTimes(1);
    expect(second.outcome.tail?.wrapper.tag).toBe('sandbox_changes');
    expect(second.outcome.tail?.content).toEqual({
      text: formatSandboxChanges([report]),
      type: 'text',
    });
  });

  it('keeps only the rendered file fields, so a re-signed url is not a change', async () => {
    const first = await step({
      files: [{ ...report, url: 'https://s3/report.csv?sig=1' }],
    });
    const pinned = first.bindSandboxContext.mock.calls[0][0];
    expect(pinned.uploadedFiles).toEqual({ notes: [], value: [report] });

    const second = await step({
      files: [{ ...report, url: 'https://s3/report.csv?sig=2' }],
      pinned,
    });
    expect(second.outcome.tail).toBeUndefined();
  });

  it('pins a stored snapshot continued unchanged without writing it back', async () => {
    const stored = snapshot();
    redisGet.mockResolvedValue(stored);
    const warmTurn = [
      { createdAt: at(0), id: 'u1', role: 'user' },
      { createdAt: at(1), id: 'a1', role: 'assistant' },
      { createdAt: at(3), id: 'u2', role: 'user' },
    ];

    const { bindSandboxContext, outcome } = await step({
      files: [report],
      messages: warmTurn,
    });

    expect(bindSandboxContext).toHaveBeenCalledWith(stored);
    expect(redisSet).not.toHaveBeenCalled();
    expect(outcome).toEqual({});
  });

  it('reads and writes nothing when the step never asks for a sandbox fact', async () => {
    const resolver = createSandboxContextResolver({
      agentId: 'agent-1',
      ctx: {} as never,
      state: { origin: { topicId: 't1' } } as never,
      turn: { cacheTtlMs: TTL, messages },
    });
    expect(await resolver.finish()).toEqual({});
    expect(redisGet).not.toHaveBeenCalled();
  });
});
