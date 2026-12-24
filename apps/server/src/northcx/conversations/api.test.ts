// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  answer,
  failure,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { ConversationsApi } from './api';

const service = new ConversationsApi(SERVER, KEY);

mockAgentServer();

describe('ConversationsApi', () => {
  it('searches conversations with only the filters given', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    answer({ conversations: [{ sessionId: 's1' }] });

    await expect(
      service.conversations({
        agentId: 'support',
        days: 7,
        handedOff: false,
        q: "it's late & lost",
      }),
    ).resolves.toEqual({ conversations: [{ sessionId: 's1' }], more: false });

    const url = new URL(sent().url);
    expect(url.pathname).toBe('/v1/conversations/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      agent: 'support',
      from: String(1_800_000_000 - 7 * 86_400),
      handedOff: 'false',
      limit: '200',
      q: "it's late & lost",
    });
  });

  it('says when NorthCX may hold more conversations than it returned', async () => {
    answer({ conversations: Array.from({ length: 200 }, (_, i) => ({ sessionId: `s${i}` })) });

    await expect(service.conversations({})).resolves.toMatchObject({ more: true });
  });

  it.each([
    [true, 'PUT'],
    [false, 'DELETE'],
  ])('tags a conversation (on: %s) with %s and no body', async (on, method) => {
    answer({ tags: [] });

    await service.tag('s/1', 'late', on);

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/sessions/s%2F1/tags/late');
    expect(init).toMatchObject({ body: undefined, method });
  });

  it('warns that a tag may have been saved when the connection drops', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await failure(service.tag('s1', 'late', true));

    expect(error.message).toContain('may still have gone through');
  });

  it('keeps an id inside its own path segment', async () => {
    answer({});

    await service.conversation('../agents?x=1#y');

    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/sessions/..%2Fagents%3Fx%3D1%23y/transcript',
    );
  });

  it('deletes one conversation, and no other route', async () => {
    fetchMock.mockImplementation(async () => Response.json({ removed: { messages: 2 } }));

    await service.eraseConversation('web/1');
    expect(new URL(sent().url).pathname).toBe('/v1/privacy/sessions/web%2F1');
    expect(sent().init.method).toBe('DELETE');
    await expect(service.eraseConversation('..')).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
