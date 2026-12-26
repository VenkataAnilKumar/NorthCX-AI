// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { isUniqueViolation } from '../../utils/uniqueViolation';
import { checkpointTaskMatcher, checkpointTaskPairsMatch } from '../task/checkpoint';
import { isTaskIdentifierUniqueViolation, withStaleReposCleared } from '../task/utils';

describe('task checkpoint helpers', () => {
  it('treats missing legacy ids as an empty label list', () => {
    expect(checkpointTaskPairsMatch(undefined, [{ id: 'task_a', identifier: 'T-1' }])).toBe(false);
    expect(checkpointTaskPairsMatch(undefined, [])).toBe(true);
  });

  it('matches nothing when neither ids nor pairs are stored', () => {
    const matches = checkpointTaskMatcher(undefined, undefined);

    expect(matches({ id: 'task_a', identifier: 'T-1' })).toBe(false);
  });
});

describe('task withStaleReposCleared', () => {
  it('leaves the write untouched when the previous config is null', () => {
    const data = { assigneeAgentId: 'agent-b' };

    expect(withStaleReposCleared({ assigneeAgentId: 'agent-a', config: null }, data)).toBe(data);
  });
});

describe('task isTaskIdentifierUniqueViolation', () => {
  it('is the shared unique-violation check', () => {
    expect(isTaskIdentifierUniqueViolation).toBe(isUniqueViolation);
  });
});
