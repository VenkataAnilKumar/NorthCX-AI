import { describe, expect, it } from 'vitest';

import { heteroOperationCapabilities } from './heteroOperationCapabilities';

describe('heteroOperationCapabilities', () => {
  it('grants history reads and Channel messaging only to a Channel dispatch', () => {
    expect(heteroOperationCapabilities({ channel: true })).toEqual(
      expect.arrayContaining(['channel:read', 'channel:message']),
    );
    expect(heteroOperationCapabilities()).not.toContain('channel:read');
    expect(heteroOperationCapabilities()).not.toContain('channel:message');
  });
  it('keeps Channel messaging out of bot, chat, Task and server-started runs', () => {
    expect(heteroOperationCapabilities({ userTurn: true })).not.toContain('channel:message');
    expect(heteroOperationCapabilities({ taskId: 'task_1', userTurn: true })).not.toContain(
      'channel:message',
    );
    expect(heteroOperationCapabilities()).not.toContain('channel:message');
  });

  it('keeps Topic posting off by default without affecting credential requests', () => {
    const capabilities = heteroOperationCapabilities({ userTurn: true });
    expect(capabilities).not.toContain('channel:post');
    expect(capabilities).toContain('vault:request');
  });

  it('lets a user Topic turn list and post without granting Channel history or Agent asks', () => {
    const capabilities = heteroOperationCapabilities({
      channelsEnabled: true,
      userTurn: true,
    });
    expect(capabilities).toContain('channel:post');
    expect(capabilities).not.toContain('channel:read');
    expect(capabilities).not.toContain('channel:message');
  });

  it('gives a server-started run only its own callbacks, tools and Works', () => {
    expect(heteroOperationCapabilities()).toEqual([
      'caller:act',
      'hetero:ingest',
      'hetero:finish',
      'hetero:intervention:read',
      'tools:exec',
      'work:write',
    ]);
  });

  it.each([
    ['an ordinary run', {}],
    ['a Task run', { taskId: 'task_1' }],
    ['a Channel dispatch', { channel: true }],
    ['a user turn', { userTurn: true }],
  ])('lets %s register its own Works', (_, options) => {
    expect(heteroOperationCapabilities(options)).toContain('work:write');
  });

  it.each([
    ['an ordinary run', {}],
    ['a Task run', { taskId: 'task_1' }],
    ['a Channel dispatch', { channel: true }],
    ['a user turn', { userTurn: true }],
  ])('lets %s run its agent’s NorthCX tools', (_, options) => {
    expect(heteroOperationCapabilities(options)).toContain('tools:exec');
  });

  it('lets a turn the user sent in their own conversation ask them for keys on a card', () => {
    expect(heteroOperationCapabilities({ userTurn: true })).toContain('vault:request');
  });

  it.each([
    ['an ordinary server-started run', {}],
    ['a Task run', { taskId: 'task_1', userTurn: true }],
    ['a Channel dispatch', { channel: true, userTurn: true }],
    ['a turn another agent or a bot user sent', { agentSent: true, userTurn: true }],
    ['a share visitor run', { shareVisitor: true, userTurn: true }],
  ])('keeps credential cards out of %s', (_, options) => {
    expect(heteroOperationCapabilities({ ...options, channelsEnabled: true })).not.toContain(
      'channel:post',
    );
    expect(heteroOperationCapabilities(options)).not.toContain('vault:request');
  });
});

describe('heteroOperationCapabilities for a share visitor', () => {
  it.each([
    ['a task', { taskId: 'task_1', userTurn: true }],
    ['a chat turn', { userTurn: true }],
  ])('grants only the run callbacks and its own Works for %s', (_, options) => {
    expect(heteroOperationCapabilities({ ...options, shareVisitor: true })).toEqual([
      'hetero:ingest',
      'hetero:finish',
      'hetero:intervention:read',
      'work:write',
    ]);
  });

  it('lets a Channel run reach only the Agent’s owner, without reading or messaging Channels', () => {
    expect(heteroOperationCapabilities({ channel: true, shareVisitor: true })).toEqual([
      'hetero:ingest',
      'channel:owner',
      'hetero:finish',
      'hetero:intervention:read',
      'work:write',
    ]);
  });
});
