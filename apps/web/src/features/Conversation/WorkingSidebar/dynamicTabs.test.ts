import { describe, expect, it } from 'vitest';

import { isCanvasTab, isDynamicTab } from './dynamicTabs';

describe('canvas tabs', () => {
  it('belong to one conversation, unlike the files tab', () => {
    expect(isCanvasTab('canvas:cvs_1')).toBe(true);
    expect(isDynamicTab('canvas:cvs_1')).toBe(true);
    expect(isCanvasTab('files')).toBe(false);
    expect(isDynamicTab('files')).toBe(false);
  });
});
