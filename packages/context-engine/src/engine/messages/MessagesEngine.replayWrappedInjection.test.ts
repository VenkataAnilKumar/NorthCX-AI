import type { UIChatMessage } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import { MessagesEngine } from './MessagesEngine';
import type { MessagesEngineParams } from './types';

const reply = {
  content: 'Mention the 128G mac here',
  id: 'u1',
  metadata: {
    contextSelections: [
      {
        content: 'Asked yesterday whether it took off',
        id: 'sel',
        messageId: 'a0',
        senderName: 'Writer',
        source: 'message',
      },
    ],
    sentAt: { time: '2026-01-01T00:00:00Z', timezone: 'UTC' },
  },
  role: 'user',
} as UIChatMessage;

const process = (
  invocationId: string,
  messages: UIChatMessage[],
  overrides: Partial<MessagesEngineParams> = {},
) =>
  new MessagesEngine({
    contextReplay: { invocationId },
    messages,
    model: 'gpt-4',
    provider: 'openai',
    systemRole: 'persona',
    ...overrides,
  }).process();

describe('context replay with a quoted reply', () => {
  it.each([
    ['蓝队赢得了春季邀请赛', '哪里有那场的回放？'],
    ['红队赢得了第七场双打赛', '这场有直播吗？'],
  ])('keeps the reply to %s in the user request across replay', async (selected, question) => {
    const history = {
      content: `夏季主赛有直播。${selected}。`,
      id: 'a0',
      role: 'assistant',
    } as UIChatMessage;
    const followUp: UIChatMessage = {
      ...reply,
      content: question,
      metadata: {
        contextSelections: [
          {
            content: selected,
            id: 'sel',
            messageId: 'a0',
            senderName: 'Writer',
            source: 'message',
            surrounding: `夏季主赛有直播。${selected}。`,
          },
        ],
        sentAt: reply.metadata?.sentAt,
      },
    };
    const first = await process('a1', [history, followUp]);
    const turn = first.messages.find(
      (m) => typeof m.content === 'string' && m.content.includes(question),
    );
    const [request, context] = String(turn?.content).split('<!-- SYSTEM CONTEXT');
    expect(request).toContain('<reply_guidance>');
    expect(request).toContain(`<selected_text>${selected}</selected_text>`);
    expect(request.trimEnd().endsWith(question)).toBe(true);
    expect(context).toContain('<sent_at');
    expect(context).not.toContain(selected);

    const next = await process('a2', [
      history,
      followUp,
      {
        content: 'answer',
        id: 'a1',
        metadata: { contextReplay: first.metadata.contextReplaySnapshot },
        role: 'assistant',
      } as UIChatMessage,
      { content: '介绍一下主赛', id: 'u2', role: 'user' } as UIChatMessage,
    ]);
    expect(next.messages.map((m) => m.content)).toContain(turn?.content);
    expect(JSON.stringify(next.messages).match(/<selected_text>/g)).toHaveLength(1);
  });
});
