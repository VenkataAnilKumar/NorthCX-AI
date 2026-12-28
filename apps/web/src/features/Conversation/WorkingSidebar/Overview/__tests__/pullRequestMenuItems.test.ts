import { describe, expect, it, vi } from 'vitest';

import { buildPullRequestMenuItems, type PullRequestMenuParams } from '../pullRequestMenuItems';

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

const handlers = () => ({
  onCopyLink: vi.fn(),
  onDismiss: vi.fn(),
  onOpenOnGithub: vi.fn(),
});

const build = (overrides: Partial<PullRequestMenuParams> = {}) =>
  buildPullRequestMenuItems({
    ...handlers(),
    t,
    ...overrides,
  });

const byKey = (items: ReturnType<typeof build>, key: string) =>
  (items as any[]).find((item) => item?.key === key);

const keysOf = (items: ReturnType<typeof build>) =>
  items.map((item: any) => item?.key ?? item?.type);

describe('buildPullRequestMenuItems', () => {
  it('lists open and copy, then remove after a divider', () => {
    const items = build();
    expect(keysOf(items)).toEqual(['openOnGithub', 'copyLink', 'divider', 'dismiss']);
    expect(byKey(items, 'dismiss')).toMatchObject({ danger: true });
  });

  it('runs each handler from its item', () => {
    const h = handlers();
    const items = build(h);

    byKey(items, 'openOnGithub').onClick();
    byKey(items, 'copyLink').onClick();
    byKey(items, 'dismiss').onClick();

    expect(h.onOpenOnGithub).toHaveBeenCalledTimes(1);
    expect(h.onCopyLink).toHaveBeenCalledTimes(1);
    expect(h.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('leaves remove out where the row cannot be removed', () => {
    const items = build({ onDismiss: undefined });
    expect(byKey(items, 'dismiss')).toBeUndefined();
    expect(keysOf(items)).toEqual(['openOnGithub', 'copyLink']);
  });
});
