import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { formatNotificationRelativeTime } from './formatNotificationRelativeTime';

dayjs.extend(relativeTime);

describe('formatNotificationRelativeTime', () => {
  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-16T12:00:00Z'));
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  it('says how long ago it was', () => {
    expect(formatNotificationRelativeTime('2026-07-16T10:00:00Z')).toBe('2 hours ago');
  });

  it('returns an empty string for an invalid date', () => {
    expect(formatNotificationRelativeTime('invalid date')).toBe('');
  });
});
