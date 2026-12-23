import { describe, expect, it } from 'vitest';

import { type NavItem } from '@/hooks/useNavLayout';

import { resolveHeaderItems } from './headerItems';

const item = (key: string, extra: Partial<NavItem> = {}): NavItem => ({
  icon: null,
  key,
  title: key,
  ...extra,
});

describe('resolveHeaderItems', () => {
  it('groups the pinned rows under their headings and sets Search and Files apart', () => {
    const { files, groups, search } = resolveHeaderItems([
      item('search'),
      item('home'),
      item('inbox', { group: 'Work' }),
      item('tasks', { group: 'Work' }),
      item('customer-agents', { group: 'Build' }),
      item('project'),
      item('resource'),
    ]);

    expect(groups.map(({ items, title }) => [title, items.map(({ key }) => key)])).toEqual([
      [undefined, ['home']],
      ['Work', ['inbox', 'tasks']],
      ['Build', ['customer-agents']],
    ]);
    expect(search?.key).toBe('search');
    expect(files?.key).toBe('resource');
  });

  it('drops hidden items, and a heading with nothing under it', () => {
    const { groups, search } = resolveHeaderItems([
      item('search', { hidden: true }),
      item('customer-agents', { group: 'Build', hidden: true }),
    ]);

    expect(groups).toEqual([]);
    expect(search).toBeUndefined();
  });
});
