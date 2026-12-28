import { describe, expect, it } from 'vitest';

import type { TaskGroupListValue, TaskListValue } from './projection';
import { taskGroupListEntity, taskListEntity } from './projection';

const row = (id: string) =>
  ({ id, identifier: id, status: 'backlog' }) as TaskListValue['items'][number];

describe('a change to one task', () => {
  it('shows on its row and leaves the others in place', () => {
    const list: TaskListValue = { items: [row('a'), row('b')], total: 2 };

    const next = taskListEntity.map(list, 'a', (task) => ({ ...task, name: 'renamed' }));

    expect(next?.items.map((task) => [task.id, task.name])).toEqual([
      ['a', 'renamed'],
      ['b', undefined],
    ]);
    expect(next?.total).toBe(2);
  });

  it('shows on its card and leaves the column in place', () => {
    const board: TaskGroupListValue = {
      groupBy: 'status',
      groups: [
        {
          hasMore: false,
          key: 'backlog',
          limit: 50,
          offset: 0,
          tasks: [row('a'), row('b')],
          total: 2,
        },
      ],
    };

    const next = taskGroupListEntity.map(board, 'a', (task) => ({ ...task, name: 'renamed' }));

    expect(next?.groups[0].tasks.map((task) => [task.id, task.name])).toEqual([
      ['a', 'renamed'],
      ['b', undefined],
    ]);
    expect(next?.groups[0].total).toBe(2);
  });
});
