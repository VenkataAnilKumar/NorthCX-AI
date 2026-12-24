import { RequestTrigger } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import spend from './spend';

const missingTriggerLabels = (resources: Record<string, string>) =>
  Object.values(RequestTrigger).filter(
    (trigger) => !resources[`table.columns.trigger.enums.${trigger}`],
  );

describe('spend trigger labels', () => {
  it('labels every request trigger', () => {
    expect(missingTriggerLabels(spend)).toEqual([]);
  });
});
