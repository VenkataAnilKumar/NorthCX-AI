// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  answer,
  expectPosted,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { QualityApi } from './api';

const service = new QualityApi(SERVER, KEY);

mockAgentServer();

describe('QualityApi', () => {
  it.each([
    ['/v1/quality/judge', () => service.opinion('s1'), { sessionId: 's1' }],
    [
      '/v1/quality/coaching',
      () => service.addCoachingNote({ about: 'Support agent', note: 'Well done', sessionId: 's1' }),
      { about: 'Support agent', note: 'Well done', sessionId: 's1' },
    ],
  ])('posts JSON to %s', async (path, run, body) => {
    answer({});

    await run();

    expectPosted(path, body);
  });

  it('adds ordinary conversations to the review queue as the scorecard says', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(2_000_000_000);
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        String(url).includes('/rubric')
          ? { sample: 0.25 }
          : { queue: [{ review: null, sessionId: 's1' }] },
      ),
    );

    await expect(
      service.reviewQueue({ agentId: 'support', days: 7, reviewed: false }),
    ).resolves.toEqual({ items: [{ review: null, sessionId: 's1' }], more: false });

    const { pathname, searchParams } = new URL(sent(1).url);
    expect(pathname).toBe('/v1/reviews/queue');
    expect(Object.fromEntries(searchParams)).toEqual({
      agent: 'support',
      from: String(2_000_000 - 7 * 86_400),
      includeReviewed: 'false',
      limit: '200',
      sample: '0.25',
    });
  });

  it('looks for finished reviews among all conversations', async () => {
    const queue = Array.from({ length: 200 }, (_, i) => ({ review: i === 3 ? {} : null }));
    answer({ queue });

    const result = await service.reviewQueue({ days: 30, reviewed: true });

    expect(result).toEqual({ items: [{ review: {} }], more: true });
    expect(new URL(sent().url).searchParams.get('sample')).toBe('1');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
