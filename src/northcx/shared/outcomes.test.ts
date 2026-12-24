import { describe, expect, it } from 'vitest';

import { outcomeOf } from './outcomes';

describe('outcomeOf', () => {
  it.each([
    ['completed', false, 'agent', 'Answered by the agent'],
    ['completed', true, 'person', 'Passed to a person'],
    ['escalated', true, 'person', 'Passed to a person'],
    ['needs_approval', true, 'person', 'Sent for approval'],
    ['failed', true, 'neutral', 'Failed'],
    ['in_review', false, 'neutral', 'In review'],
  ])('%s (handed off: %s) is %s: %s', (lastStatus, handedOff, actor, label) => {
    expect(outcomeOf({ handedOff, lastStatus })).toMatchObject({ actor, label });
  });
});
